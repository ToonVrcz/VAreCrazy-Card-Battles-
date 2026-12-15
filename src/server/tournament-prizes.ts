import type { MatchRow, TConfig, TournamentRow } from './tournament-types.ts';

type Tx = { query: <T = any>(sql: string, p?: any[]) => Promise<{ rows: T[] }> };

/** Pays the prizes of a finished tournament, once per player (primary key `(tournament_id, player_id)`; only rows that were really inserted credit the wallet).
 *  Places: champion 1, runner-up 2 (the other player of the champion's last real match), losers of the round before that match 3 (they share the `semi` prize),
 *  every other player who played at least one real match (a bye alone does not count) 4 (`participation`). Disqualified and removed players get nothing.
 *  Safe to call again and for a tournament that has not finished (then it does nothing). Must run inside a transaction. */
export async function payPrizes(tx: Tx, tid: string): Promise<void> {
  const t = (await tx.query<TournamentRow>(`SELECT * FROM tournaments WHERE id=$1 FOR UPDATE`, [tid])).rows[0];
  if (!t || t.status !== 'finished' || !t.champion_player_id || t.kind === 'friendly') return;   // friendly rooms have no prizes and no trophies
  const champ = t.champion_player_id, cfg = t.config as TConfig;
  const real = (await tx.query<MatchRow>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND p0 IS NOT NULL AND p1 IS NOT NULL AND result_reason IS DISTINCT FROM 'bye' ORDER BY round, slot`, [tid])).rows;
  const ok = new Set((await tx.query<any>(`SELECT player_id FROM tournament_entries WHERE tournament_id=$1 AND status NOT IN ('dq','removed')`, [tid])).rows.map(r => r.player_id as string));
  const place = new Map<string, number>();
  const fin = [...real].reverse().find(m => m.status === 'done' && m.winner_player_id === champ);
  const loserOf = (m: MatchRow) => (m.winner_player_id === m.p0 ? m.p1 : m.p0) as string;
  if (fin) {
    place.set(champ, 1);
    place.set(loserOf(fin), 2);
    for (const m of real) if (m.round === fin.round - 1 && m.status === 'done' && !place.has(loserOf(m))) place.set(loserOf(m), 3);
  } else place.set(champ, 1);
  for (const m of real) for (const p of [m.p0!, m.p1!]) if (!place.has(p)) place.set(p, 4);
  const amount = (pl: number) => (pl === 1 ? cfg.prizes.first : pl === 2 ? cfg.prizes.second : pl === 3 ? cfg.prizes.semi : cfg.prizes.participation);
  for (const [pid, pl] of place) {
    if (!ok.has(pid)) continue;
    const a = amount(pl);
    const ins = await tx.query(`INSERT INTO tournament_prizes(tournament_id, player_id, place, points, coin) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (tournament_id, player_id) DO NOTHING RETURNING 1`, [tid, pid, pl, a.points, a.coin]);
    if (pl <= 3) await tx.query(`UPDATE tournament_entries SET final_place=$3 WHERE tournament_id=$1 AND player_id=$2`, [tid, pid, pl]);
    if (!ins.rows.length || (a.points <= 0 && a.coin <= 0)) continue;   // already paid earlier, or nothing to pay
    await tx.query(`UPDATE players SET points = points + $2, vrcoin = vrcoin + $3 WHERE id=$1`, [pid, a.points, a.coin]);
    await tx.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'tournament',$2,$3,$4)`, [pid, a.points, a.coin, tid]);
  }
}
