// Story Mode duels run on play_rooms with a server-side bot in seat 1. The bot has no token and no browser: every request that touches the room
// (a poll that ticks, or the human's action) lets the bot play out its moves before the state is saved.
import { act, type Game, type Action } from '../engine/game.ts';
import { botPick, type BotLevel } from '../engine/bot.ts';
import type { ArenaMeta, ArenaResult } from './arena.ts';
import { mover, turnLen, forfeit, type RoomMeta } from '../engine/turn-timer.ts';

export interface CampaignMeta { story: string; duel: string; pays: boolean; item: string | null; rewardCard?: string; level: BotLevel; scripted?: boolean; tier?: 'easy' | 'normal' | 'hard' }
export const BOT_SEAT = 1 as const;
export const BOT_ACTION_CAP = 400, BOT_FORCE_CAP = 20;
/** A tournament bot may sit in either seat. */
export interface RoomBot { seat: 0 | 1; level: 'easy' | 'normal' | 'hard' }
export type CampaignRoomMeta = RoomMeta & { campaign?: CampaignMeta; bot?: RoomBot; arena?: ArenaMeta; arenaResult?: ArenaResult; arenaResults?: ArenaResult[] };
export const hasBot = (m: CampaignRoomMeta) => !!(m.campaign || m.bot || (m.arena && !m.arena.pvp));
export const botSeat = (m: CampaignRoomMeta): 0 | 1 => m.bot?.seat ?? BOT_SEAT;

/** Start of a bot game: a hard bot gets the same extra opening card as everywhere else, and moves at once if it goes first. */
export function openBot(g: Game, meta: CampaignRoomMeta, now: number): Game {
  if (meta.bot?.level === 'hard') { const p = g.players[meta.bot.seat], c = p.deck.shift(); if (c) p.hand.push(c); }
  return advanceBot(g, meta, now);
}

/** Plays the bot's moves until the human is the mover or the game is over. Always terminates: after BOT_ACTION_CAP normal actions it only
 *  tries to end the turn / pass (BOT_FORCE_CAP times); if even that fails the bot seat forfeits so the human is never stuck behind a stalled bot. */
export function advanceBot(g: Game, meta: CampaignRoomMeta, now: number): Game {
  const seat = botSeat(meta);
  meta.seen[seat] = now;
  const level = meta.bot?.level ?? meta.campaign?.level ?? (meta.arena ? 'easy' : 'normal');
  const tryAct = (a: Action): boolean => { try { g = act(g, a); acted = true; return true; } catch { return false; } };
  let n = 0, acted = false;
  while (g.winner === null && mover(g) === seat) {
    n++;
    if (n <= BOT_ACTION_CAP) { let a: Action | null = null; try { a = botPick(g, level); } catch { a = null; } if (a && tryAct(a)) continue; }
    if (n > BOT_ACTION_CAP + BOT_FORCE_CAP || !(tryAct({ t: 'next' }) || tryAct({ t: 'pass' }))) { forfeit(g, seat, 'left', meta); break; }
  }
  if (acted) meta.deadline = g.winner !== null ? null : now + turnLen(meta);   // the human's clock starts when the bot hands the turn over (a mere poll must not restart it)
  return g;
}
