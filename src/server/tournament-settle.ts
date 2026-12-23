import type { Game } from '../engine/game.ts';
import type { RoomMeta } from '../engine/turn-timer.ts';
import { completeMatch, botLevels, type Tx } from './tournament-flow.ts';
import type { MatchRow, TConfig } from './tournament-types.ts';

export type GameReason = 'played' | 'forfeit' | 'timeout' | 'absent' | 'walkover';

/** Books one finished game of a match (called with the tournament row already locked): appends it to `games`, counts the win, and either ends the match
 *  (a player reached ceil(best_of/2) wins) or opens the next preparation window (`betweenGameSeconds`; with 0 both players are marked ready so the next game starts at once).
 *  Returns true when the match ended. */
export async function applyGameResult(tx: Tx, m: MatchRow, winnerSeat: 0 | 1, reason: GameReason, turns: number): Promise<boolean> {
  const wins = [m.wins[0], m.wins[1]]; wins[winnerSeat]++;
  const games = [...m.games, { gameNo: m.game_no, winnerSeat, reason, turns }];
  const need = Math.ceil(m.best_of / 2);
  if (wins[winnerSeat] >= need) {
    await tx.query(`UPDATE tournament_matches SET wins=$2::int[], games=$3::jsonb WHERE id=$1`, [m.id, `{${wins.join(',')}}`, JSON.stringify(games)]);
    await completeMatch(tx, m.id, (winnerSeat === 0 ? m.p0 : m.p1)!, reason === 'walkover' ? 'walkover' : 'played');
    return true;
  }
  const cfg = (await tx.query<{ config: TConfig }>(`SELECT config FROM tournaments WHERE id=$1`, [m.tournament_id])).rows[0].config, secs = cfg.betweenGameSeconds;
  const bots = await botLevels(tx, m.tournament_id), ready = [m.p0, m.p1].map(p => secs === 0 || bots.has(p!) ? 't' : 'f');
  await tx.query(`UPDATE tournament_matches SET wins=$2::int[], games=$3::jsonb, game_no=game_no+1, status='prep', ready=$4::boolean[], prep_deadline=now() + make_interval(secs => $5) WHERE id=$1`,
    [m.id, `{${wins.join(',')}}`, JSON.stringify(games), `{${ready.join(',')}}`, secs]);
  return false;
}

/** Room hook: a tournament game just ended (`Rooms.settle` calls this instead of paying PvP rewards or writing pvp_matches). A game that is not the match's current one is ignored. */
export async function settleTournament(tx: Tx, _profiles: (string | null)[], g: Game, meta: RoomMeta & { tournament: { tid: string; matchId: string; gameNo: number } }): Promise<void> {
  if (g.winner === null) return;
  await tx.query(`SELECT 1 FROM tournaments WHERE id=$1 FOR UPDATE`, [meta.tournament.tid]);   // lock order: tournament, then match
  const m = (await tx.query<MatchRow>(`SELECT * FROM tournament_matches WHERE id=$1 FOR UPDATE`, [meta.tournament.matchId])).rows[0];
  if (!m || m.status !== 'playing' || m.game_no !== meta.tournament.gameNo) return;
  const reason: GameReason = meta.endReason === 'timeout' ? 'timeout' : meta.endReason === 'absent' ? 'absent' : meta.forfeit !== null && meta.forfeit !== undefined ? 'forfeit' : 'played';
  await applyGameResult(tx, m, g.winner, reason, g.turn);
}
