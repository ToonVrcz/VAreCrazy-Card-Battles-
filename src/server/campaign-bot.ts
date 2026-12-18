// Story Mode duels run on play_rooms with a server-side bot in seat 1. The bot has no token and no browser: every request that touches the room
// (a poll that ticks, or the human's action) lets the bot play out its moves before the state is saved.
import { act, type Game, type Action } from '../engine/game.ts';
import { botPick, type BotLevel } from '../engine/bot.ts';
import { mover, turnLen, forfeit, type RoomMeta } from '../engine/turn-timer.ts';

export interface CampaignMeta { story: string; duel: string; pays: boolean; item: string | null; rewardCard?: string; level: BotLevel; scripted?: boolean; tier?: 'easy' | 'normal' | 'hard' }
export const BOT_SEAT = 1 as const;
export const BOT_ACTION_CAP = 400, BOT_FORCE_CAP = 20;
export type CampaignRoomMeta = RoomMeta & { campaign?: CampaignMeta };

/** Plays the bot's moves until the human is the mover or the game is over. Always terminates: after BOT_ACTION_CAP normal actions it only
 *  tries to end the turn / pass (BOT_FORCE_CAP times); if even that fails the bot seat forfeits so the human is never stuck behind a stalled bot. */
export function advanceBot(g: Game, meta: CampaignRoomMeta, now: number): Game {
  meta.seen[BOT_SEAT] = now;
  const level = meta.campaign?.level ?? 'normal';
  const tryAct = (a: Action): boolean => { try { g = act(g, a); acted = true; return true; } catch { return false; } };
  let n = 0, acted = false;
  while (g.winner === null && mover(g) === BOT_SEAT) {
    n++;
    if (n <= BOT_ACTION_CAP) { let a: Action | null = null; try { a = botPick(g, level); } catch { a = null; } if (a && tryAct(a)) continue; }
    if (n > BOT_ACTION_CAP + BOT_FORCE_CAP || !(tryAct({ t: 'next' }) || tryAct({ t: 'pass' }))) { forfeit(g, BOT_SEAT, 'left', meta); break; }
  }
  if (acted) meta.deadline = g.winner !== null ? null : now + turnLen(meta);   // the human's clock starts when the bot hands the turn over (a mere poll must not restart it)
  return g;
}
