// Story Mode ("campaign") player-facing service: story list, per-story script + progress. Duel rooms live in rooms.ts, payouts in campaign-settle.ts.
import { AppError, type CardService } from './service.ts';
import { Economy, ECONOMY } from './economy.ts';
import { randomInt } from 'node:crypto';
import { CAMPAIGN, dailyUsed } from './campaign-rules.ts';
import { Rooms } from './rooms.ts';
import { StoryDecks } from './story-decks.ts';
import { getScript, listScripts, publicScript } from './campaign-script.ts';
import type { Script } from '../engine/story-types.ts';

const itemsOf = (s: Script, cleared: string[]) => s.duels.filter(d => d.item && cleared.includes(d.id)).map(d => d.item as string);

/** Story reward draw tier for a roll in [0,100): 90% rare, +10% higher tier (7.5% epic, 2.5% legendary; owner 2026-12-14). */
export function storyDrawTier(roll: number): 'rare' | 'epic' | 'legendary' { return roll < 90 ? 'rare' : roll < 97.5 ? 'epic' : 'legendary'; }

export class Campaign {
  private eco: Economy; private rooms: Rooms;
  constructor(private svc: CardService) { this.eco = new Economy(svc); this.rooms = new Rooms(svc); }
  private get db(): any { return this.svc.db; }
  private async cleared(pid: string, storyId: string): Promise<string[]> {
    return (await this.db.query(`SELECT duel_id FROM campaign_progress WHERE player_id=$1 AND story_id=$2`, [pid, storyId])).rows.map((r: any) => r.duel_id);
  }
  private async daily(pid: string) { return { used: await dailyUsed(this.db, pid), cap: CAMPAIGN.dailyCap, perWin: CAMPAIGN.pointsPerWin }; }

  async list(key?: string) {
    const pid = await this.eco.resolveRequired(key);
    const stories = [];
    for (const s of listScripts()) stories.push({ id: s.id, title: s.title, cover: s.cover, items: { have: itemsOf(s, await this.cleared(pid, s.id)).length, total: s.items.length } });
    return { stories, daily: await this.daily(pid) };
  }
  async get(key: string | undefined, storyId: string) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const cleared = await this.cleared(pid, storyId);
    return { script: publicScript(s), cleared, items: itemsOf(s, cleared), daily: await this.daily(pid) };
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
  async startDuel(key: string | undefined, storyId: string, duelId: string, deck?: unknown, evo?: unknown) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const duel = s.duels.find(d => d.id === duelId); if (!duel) throw new AppError(404, 'ไม่พบการดวลนี้');
    return this.rooms.createCampaign({ pid, deck, evo, duel: await new StoryDecks(this.svc).override(duel), storyId });
  }

  /** The duel that ends the story (last duel node of the last chapter). Beating it = the story is finished. */
  private finalDuel(s: Script): string | null {
    const nodes = s.chapters[s.chapters.length - 1]?.nodes ?? [];
    for (let i = nodes.length - 1; i >= 0; i--) { const n: any = nodes[i]; if (n.kind === 'duel') return n.duel; }
    return null;
  }
  /** One-time reward (owner 2026-12-14): after finishing the story the player draws ONE rare-tier card from the draw pool. Claimed once per profile and story. */
  async rareDraw(key: string | undefined, storyId: string) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const fin = this.finalDuel(s), eligible = !!fin && (await this.cleared(pid, storyId)).includes(fin);
    const row = (await this.db.query(`SELECT r.card_id, c.name, c.card_type type, c.draw_tier tier FROM campaign_rewards r LEFT JOIN cards c ON c.character_id=r.card_id WHERE r.player_id=$1 AND r.story_id=$2 AND r.kind='rare_draw'`, [pid, storyId])).rows[0];
    return { eligible, claimed: !!row, card: row ? { id: row.card_id, name: row.name, type: row.type, tier: row.tier } : null };
  }
  async claimRareDraw(key: string | undefined, storyId: string) {
    const pid = await this.eco.resolveRequired(key);
    const s = getScript(storyId); if (!s) throw new AppError(404, 'ไม่พบเรื่องนี้');
    const fin = this.finalDuel(s);
    return this.db.transaction(async (tx: any) => {
      await tx.query(`SELECT id FROM players WHERE id=$1 FOR UPDATE`, [pid]);
      if (!fin || !(await tx.query(`SELECT 1 FROM campaign_progress WHERE player_id=$1 AND story_id=$2 AND duel_id=$3`, [pid, storyId, fin])).rows.length) throw new AppError(403, 'ต้องเล่น Story จบก่อนถึงจะสุ่มได้');
      if ((await tx.query(`SELECT 1 FROM campaign_rewards WHERE player_id=$1 AND story_id=$2 AND kind='rare_draw'`, [pid, storyId])).rows.length) throw new AppError(409, 'คุณใช้สิทธิ์สุ่มการ์ดหายากของเรื่องนี้ไปแล้ว');
      const inv = await this.eco.inventory(pid, tx);
      const pool: any[] = (await tx.query(`SELECT character_id id, name, card_type type, draw_tier tier FROM cards WHERE in_draw AND status='published' AND support IS NOT NULL AND draw_tier IN ('rare','epic','legendary') ORDER BY character_id`)).rows;
      const ok = pool.filter(c => (inv.get(c.id) ?? 0) < ECONOMY.maxCopies);
      if (!ok.length) throw new AppError(409, 'คุณมีการ์ดหายากในพูลครบทุกใบแล้ว (สิทธิ์ยังไม่ถูกใช้)');
      // Owner 2026-12-14: +10% chance of a higher tier than rare. Wanted tier first, then rare, then whatever is left.
      const want = storyDrawTier(randomInt(10000) / 100), tiers = [want, 'rare', 'epic', 'legendary'];
      const cand = ok.filter(c => c.tier === tiers.find(t => ok.some(x => x.tier === t)));
      const c = cand[randomInt(cand.length)], owned = (inv.get(c.id) ?? 0) + 1;
      await tx.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=player_cards.qty+1`, [pid, c.id]);
      await tx.query(`INSERT INTO campaign_rewards(player_id,story_id,kind,card_id) VALUES ($1,$2,'rare_draw',$3)`, [pid, storyId, c.id]);
      await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'story_rare_draw',0,0,$2)`, [pid, c.id]);
      return { ok: true, card: { ...c, owned } };
    });
  }
}
