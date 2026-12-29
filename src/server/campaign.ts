// Story Mode ("campaign") player-facing service: story list, per-story script + progress. Duel rooms live in rooms.ts, payouts in campaign-settle.ts.
import { AppError, type CardService } from './service.ts';
import { Economy, ECONOMY, DRAW_POOL_SQL, DUP_REFUND, copyCap } from './economy.ts';
import { randomInt } from 'node:crypto';
import { CAMPAIGN, POINTS_BY_LEVEL, dailyUsed, storyLevel, type StoryLevel } from './campaign-rules.ts';
import { Rooms } from './rooms.ts';
import { StoryDecks } from './story-decks.ts';
import { getScript, listScripts, publicScript } from './campaign-script.ts';
import type { Script } from '../engine/story-types.ts';

/** The duels a run needs for its reward. A fixed-deck opening duel is part of the telling, pays nothing and is not in the quick duel list, so it is not required (player report 2026-12-29: 6/7 could never be finished). */
const runDuels = (s: Script) => s.duels.filter(d => !d.playerDeck);
const finished = (s: Script, done: string[]) => runDuels(s).length > 0 && runDuels(s).every(d => done.includes(d.id));
const itemsOf = (s: Script, cleared: string[]) => s.duels.filter(d => d.item && cleared.includes(d.id)).map(d => d.item as string);

/** Story reward draw tier for a roll in [0,100): 90% rare, +10% higher tier (7.5% epic, 2.5% legendary; owner 2026-12-14). */
export function storyDrawTier(roll: number): 'rare' | 'epic' | 'legendary' { return roll < 90 ? 'rare' : roll < 97.5 ? 'epic' : 'legendary'; }

/** Draw tiers tried in order for a Story reward draw (owner 2026-12-16): easy = common/uncommon, normal = rare, hard = rare + the 10% higher-tier boost. A maxed tier falls through to the next. */
export function storyTiersFor(level: StoryLevel, roll: number): string[] {
  if (level === 'easy') return roll < 70 ? ['common', 'uncommon', 'rare'] : ['uncommon', 'common', 'rare'];
  if (level === 'normal') return ['rare', 'uncommon', 'epic', 'legendary', 'common'];
  const want = storyDrawTier(roll); return [want, 'rare', 'epic', 'legendary'];
}

export class Campaign {
  private eco: Economy; private rooms: Rooms;
  constructor(private svc: CardService) { this.eco = new Economy(svc); this.rooms = new Rooms(svc); }
  private get db(): any { return this.svc.db; }
  /** Duels ever beaten at any level (permanent: items, battle history). */
  private async cleared(pid: string, storyId: string): Promise<string[]> {
    return (await this.db.query(`SELECT duel_id FROM campaign_progress WHERE player_id=$1 AND story_id=$2`, [pid, storyId])).rows.map((r: any) => r.duel_id);
  }
  /** Duels cleared in the player's CURRENT run at one level (reset when that run's reward draw is claimed). */
  private async runCleared(pid: string, storyId: string, level: StoryLevel): Promise<string[]> {
    return (await this.db.query(`SELECT duel_id FROM campaign_run WHERE player_id=$1 AND story_id=$2 AND level=$3`, [pid, storyId, level])).rows.map((r: any) => r.duel_id);
  }
  private async daily(pid: string) { return { used: await dailyUsed(this.db, pid), cap: CAMPAIGN.dailyCap, perWin: CAMPAIGN.pointsPerWin, byLevel: POINTS_BY_LEVEL }; }

  async list(key?: string) {
    const pid = await this.eco.resolveRequired(key);
    const stories = [];
    for (const s of listScripts()) if (s.id !== 'adventure') stories.push({ id: s.id, title: s.title, ...(s.subtitle ? { subtitle: s.subtitle } : {}), cover: s.cover, items: { have: itemsOf(s, await this.cleared(pid, s.id)).length, total: s.items.length } });
    return { stories, daily: await this.daily(pid) };
  }
  async get(key: string | undefined, storyId: string, level?: unknown) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const lv = storyLevel(level), ever = await this.cleared(pid, storyId);
    return { script: publicScript(s), level: lv, cleared: await this.runCleared(pid, storyId, lv), ever, items: itemsOf(s, ever), daily: await this.daily(pid) };
  }
  /** Per level: how many duels of the current run are cleared, and whether the run is complete (= a reward draw is waiting). */
  async levels(key: string | undefined, storyId: string) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const out: Record<string, { cleared: number; total: number; ready: boolean; draws: number }> = {};
    for (const lv of ['easy', 'normal', 'hard'] as const) {
      const c = await this.runCleared(pid, storyId, lv), draws = Number((await this.db.query(`SELECT count(*)::int n FROM campaign_rewards WHERE player_id=$1 AND story_id=$2 AND kind='rare_draw' AND level=$3`, [pid, storyId, lv])).rows[0].n);
      out[lv] = { cleared: runDuels(s).filter(d => c.includes(d.id)).length, total: runDuels(s).length, ready: finished(s, c), draws };
    }
    return { levels: out };
  }

  /** Battle records: per-duel win/loss totals + the most recent finished duels (display only). */
  async records(key: string | undefined, storyId: string) {
    const pid = await this.eco.resolveRequired(key);
    if (!getScript(storyId)) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const per = (await this.db.query(`SELECT duel_id, count(*) FILTER (WHERE won)::int AS wins, count(*) FILTER (WHERE NOT won)::int AS losses, max(finished_at) AS last FROM campaign_duel_log WHERE player_id=$1 AND story_id=$2 GROUP BY duel_id`, [pid, storyId])).rows;
    const recent = (await this.db.query(`SELECT duel_id, won, turns, finished_at FROM campaign_duel_log WHERE player_id=$1 AND story_id=$2 ORDER BY finished_at DESC, id DESC LIMIT 30`, [pid, storyId])).rows;
    return { perDuel: per, recent };
  }

  /** Starts a duel of a story: seat 0 is the player (own deck, or the script's fixed deck for the opening duel), seat 1 the server bot with the script's enemy deck. */
  async startDuel(key: string | undefined, storyId: string, duelId: string, deck?: unknown, evo?: unknown, level?: unknown) {
    const pid = await this.eco.resolveRequired(key); await this.eco.needWar(pid);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const duel = s.duels.find(d => d.id === duelId); if (!duel) throw new AppError(404, 'ไม่พบการดวลนี้');
    const tier = storyId === 'adventure' ? 'easy' as const : storyLevel(level), d0 = await new StoryDecks(this.svc).override(duel);
    // The chosen level sets the bot strength; the opening duel is a fixed scripted fight and keeps its own level. Bonus LP / extra cards of "very hard" duels apply on hard only.
    const d = duel.playerDeck ? d0 : { ...d0, level: tier, ...(tier === 'hard' ? {} : { bonusLp: undefined, bonusDraw: undefined }) };
    return this.rooms.createCampaign({ pid, deck, evo, duel: d, storyId, tier });
  }

  /** The duel that ends the story (last duel node of the last chapter). Beating it = the story is finished. */
  private finalDuel(s: Script): string | null {
    const nodes = s.chapters[s.chapters.length - 1]?.nodes ?? [];
    for (let i = nodes.length - 1; i >= 0; i--) { const n: any = nodes[i]; if (n.kind === 'duel') return n.duel; }
    return null;
  }
  /** Reward draw (owner 2026-12-16): finishing a whole run of the story at a level gives ONE card draw of that level's tier. The run is then reset, so the story can be played again for another draw. */
  async rareDraw(key: string | undefined, storyId: string, level?: unknown) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const lv = storyLevel(level), c = await this.runCleared(pid, storyId, lv), eligible = finished(s, c);
    const row = (await this.db.query(`SELECT r.card_id, c.name, c.card_type type, c.draw_tier tier FROM campaign_rewards r LEFT JOIN cards c ON c.character_id=r.card_id WHERE r.player_id=$1 AND r.story_id=$2 AND r.kind='rare_draw' AND r.level=$3 ORDER BY r.run DESC LIMIT 1`, [pid, storyId, lv])).rows[0];
    return { eligible, level: lv, claimed: !!row, card: row ? { id: row.card_id, name: row.name, type: row.type, tier: row.tier } : null };
  }
  async claimRareDraw(key: string | undefined, storyId: string, level?: unknown) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const lv = storyLevel(level);
    return this.db.transaction(async (tx: any) => {
      await tx.query(`SELECT id FROM players WHERE id=$1 FOR UPDATE`, [pid]);
      const done = (await tx.query(`SELECT duel_id FROM campaign_run WHERE player_id=$1 AND story_id=$2 AND level=$3`, [pid, storyId, lv])).rows.map((r: any) => r.duel_id);
      if (!finished(s, done)) throw new AppError(403, 'ต้องเล่น Story ระดับนี้ให้จบก่อนถึงจะสุ่มได้');
      const inv = await this.eco.inventory(pid, tx), fb = await this.eco.freeBase(pid, tx);
      const pool: any[] = (await tx.query(DRAW_POOL_SQL)).rows.filter((x: any) => ['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(x.tier));
      if (!pool.length) throw new AppError(409, 'ยังไม่มีการ์ดในพูลสุ่ม');
      const under = pool.filter(c => (inv.get(c.id) ?? 0) < copyCap(c.type, c.free && fb)), ok = under.length ? under : pool;   // prefer a card the player can still gain; with none left the draw pays the duplicate refund
      const tiers = storyTiersFor(lv, randomInt(10000) / 100), first = tiers.find(t => ok.some(x => x.tier === t)) ?? ok[0].tier;
      const cand = ok.filter(c => c.tier === first);
      const c = cand[randomInt(cand.length)], have = inv.get(c.id) ?? 0, dup = have >= copyCap(c.type, c.free && fb), owned = dup ? have : have + 1, refund = dup ? (DUP_REFUND[c.tier] ?? DUP_REFUND.common) : 0;
      const run = Number((await tx.query(`SELECT COALESCE(max(run),0)+1 AS n FROM campaign_rewards WHERE player_id=$1 AND story_id=$2 AND kind='rare_draw' AND level=$3`, [pid, storyId, lv])).rows[0].n);
      if (dup) { await tx.query(`UPDATE players SET points=points+$2 WHERE id=$1`, [pid, refund]); await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'draw_refund',$2,0,$3)`, [pid, refund, c.id]); }
      else await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, c.id]);
      await tx.query(`INSERT INTO campaign_rewards(player_id,story_id,kind,card_id,level,run) VALUES ($1,$2,'rare_draw',$3,$4,$5)`, [pid, storyId, c.id, lv, run]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'story_rare_draw',0,0,$2)`, [pid, c.id]);
      await tx.query(`DELETE FROM campaign_run WHERE player_id=$1 AND story_id=$2 AND level=$3`, [pid, storyId, lv]);   // the run is spent: the next draw needs the story played through again
      return { ok: true, level: lv, card: { ...c, owned, dup, refund } };
    });
  }
}
