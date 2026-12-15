import { randomInt } from 'node:crypto';
import { AppError } from './service.ts';
import { pairRound, roundCount } from '../engine/tournament-pairing.ts';
import { payPrizes } from './tournament-prizes.ts';
import type { TournamentRow, MatchRow } from './tournament-types.ts';

export type Tx = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };
export const secureRnd = (n: number) => randomInt(n);

/** Best of 3 when two rounds or fewer remain (semi-final and final), else a single game. Uses the players left, so dropouts cannot leave a final at best of 1. */
export const bestOfLeft = (activePlayers: number): 1 | 3 => (roundCount(activePlayers) <= 2 ? 3 : 1);

/** Draws the next round for the players still `active`: random pairs, the odd player out gets a bye (counted as a win). With one player left it finishes the tournament. Must run inside a transaction. */
export async function drawRound(tx: Tx, tid: string, rnd: (n: number) => number = secureRnd): Promise<{ finished: boolean }> {
  const t = (await tx.query<TournamentRow>(`SELECT * FROM tournaments WHERE id=$1 FOR UPDATE`, [tid])).rows[0];
  if (!t) throw new AppError(404, 'ไม่พบทัวร์นาเมนต์');
  const act = (await tx.query<any>(`SELECT player_id, had_bye FROM tournament_entries WHERE tournament_id=$1 AND status='active' ORDER BY registered_at, player_id`, [tid])).rows;
  if (act.length <= 1) { await finishTournament(tx, tid); return { finished: true }; }
  const round = t.current_round + 1, bo = bestOfLeft(act.length);
  const { pairs, bye } = pairRound(act.map(a => a.player_id as string), new Set(act.filter(a => a.had_bye).map(a => a.player_id as string)), rnd);
  const secs = t.config.prepSeconds;
  for (let i = 0; i < pairs.length; i++)
    await tx.query(`INSERT INTO tournament_matches(tournament_id, round, slot, best_of, p0, p1, prep_deadline) VALUES ($1,$2,$3,$4,$5,$6, now() + make_interval(secs => $7))`, [tid, round, i, bo, pairs[i][0], pairs[i][1], secs]);
  if (bye) {
    await tx.query(`INSERT INTO tournament_matches(tournament_id, round, slot, best_of, p0, p1, status, winner_player_id, result_reason) VALUES ($1,$2,$3,$4,$5,NULL,'done',$5,'bye')`, [tid, round, pairs.length, bo, bye]);
    await tx.query(`UPDATE tournament_entries SET had_bye=true WHERE tournament_id=$1 AND player_id=$2`, [tid, bye]);
  }
  await tx.query(`UPDATE tournaments SET current_round=$2 WHERE id=$1`, [tid, round]);
  return { finished: false };
}

/** Marks the tournament finished with the last active player as champion (null if nobody is left) and pays the prizes. */
export async function finishTournament(tx: Tx, tid: string): Promise<void> {
  const act = (await tx.query<any>(`SELECT player_id FROM tournament_entries WHERE tournament_id=$1 AND status='active'`, [tid])).rows;
  const champ: string | null = act.length === 1 ? act[0].player_id : null;
  if (champ) await tx.query(`UPDATE tournament_entries SET status='winner', final_place=1 WHERE tournament_id=$1 AND player_id=$2`, [tid, champ]);
  await tx.query(`UPDATE tournaments SET status='finished', finished_at=now(), champion_player_id=$2 WHERE id=$1`, [tid, champ]);
  await payPrizes(tx, tid);
}

/** Records the result of a match: marks it done, eliminates the loser, and when it was the last open match of the current round draws the next one (or finishes).
 *  A no-op for a match that is already done (so a repeated call, e.g. a settle that runs twice, cannot advance anything twice). Must run inside a transaction. */
export async function completeMatch(tx: Tx, matchId: string, winner: string, reason: NonNullable<MatchRow['result_reason']>): Promise<void> {
  const tid = (await tx.query<any>(`SELECT tournament_id FROM tournament_matches WHERE id=$1`, [matchId])).rows[0]?.tournament_id;
  if (!tid) return;
  await tx.query(`SELECT 1 FROM tournaments WHERE id=$1 FOR UPDATE`, [tid]);   // lock order everywhere: tournament, then match
  const m = (await tx.query<MatchRow>(`SELECT * FROM tournament_matches WHERE id=$1 FOR UPDATE`, [matchId])).rows[0];
  if (!m || m.status === 'done') return;
  if (winner !== m.p0 && winner !== m.p1) throw new AppError(400, 'ผู้ชนะต้องเป็นผู้เล่นในแมตช์นี้');
  const loser = winner === m.p0 ? m.p1 : m.p0;
  await tx.query(`UPDATE tournament_matches SET status='done', winner_player_id=$2, result_reason=$3 WHERE id=$1`, [matchId, winner, reason]);
  const t = (await tx.query<TournamentRow>(`SELECT * FROM tournaments WHERE id=$1 FOR UPDATE`, [m.tournament_id])).rows[0];
  const place = t?.rounds ? (m.round >= t.rounds ? 2 : m.round === t.rounds - 1 ? 3 : null) : null;   // final loser 2, semi-final loser 3 (payPrizes recomputes this when the tournament ends)
  if (loser) await tx.query(`UPDATE tournament_entries SET status='eliminated', final_place=$3 WHERE tournament_id=$1 AND player_id=$2 AND status='active'`, [m.tournament_id, loser, place]);
  if (!t || t.status !== 'running' || t.current_round !== m.round) return;
  const open = (await tx.query<any>(`SELECT count(*)::int c FROM tournament_matches WHERE tournament_id=$1 AND round=$2 AND status<>'done'`, [m.tournament_id, m.round])).rows[0].c;
  if (open === 0) await drawRound(tx, m.tournament_id);
}
