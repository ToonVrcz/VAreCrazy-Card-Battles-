// Story Mode ("campaign") player-facing service: story list, per-story script + progress. Duel rooms live in rooms.ts, payouts in campaign-settle.ts.
import { AppError, type CardService } from './service.ts';
import { Economy } from './economy.ts';
import { CAMPAIGN, dailyUsed } from './campaign-rules.ts';
import { Rooms } from './rooms.ts';
import { StoryDecks } from './story-decks.ts';
import { getScript, listScripts, publicScript } from './campaign-script.ts';
import type { Script } from '../engine/story-types.ts';

const itemsOf = (s: Script, cleared: string[]) => s.duels.filter(d => d.item && cleared.includes(d.id)).map(d => d.item as string);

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
}
