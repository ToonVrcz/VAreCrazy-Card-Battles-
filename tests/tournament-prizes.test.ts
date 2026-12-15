import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, openTournament, checkInAll, type TWorld } from './helpers/tournament-world';
import { completeMatch } from '../src/server/tournament-flow';
import { payPrizes } from '../src/server/tournament-prizes';
import { dailyUsed } from '../src/server/campaign-rules';

let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(8); }, 120_000);

const PRIZES = { first: { points: 1000, coin: 5 }, second: { points: 500, coin: 0 }, semi: { points: 200, coin: 0 }, participation: { points: 50, coin: 0 } };
const matches = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id])).rows;
const entries = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournament_entries WHERE tournament_id=$1`, [id])).rows;
const tour = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournaments WHERE id=$1`, [id])).rows[0];
const prizes = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournament_prizes WHERE tournament_id=$1 ORDER BY place, player_id`, [id])).rows;
const wallet = async (pid: string) => (await w.db.query<any>(`SELECT points, vrcoin FROM players WHERE id=$1`, [pid])).rows[0];
const ledger = async (pid: string, tid: string) => (await w.db.query<any>(`SELECT * FROM economy_ledger WHERE player_id=$1 AND kind='tournament' AND ref=$2`, [pid, tid])).rows;
const win = (mid: string, pid: string) => w.db.transaction((tx: any) => completeMatch(tx, mid, pid, 'admin'));
async function started(size: number, n: number, prizesCfg: any = PRIZES) {
  const id = await openTournament(w, size, 'checkin', { prizes: prizesCfg }); await checkInAll(w, id, n); await w.ta.start(w.admin, id, {}); return id;
}
/** Plays the whole tournament: in every open match the p0 wins. Returns the final match. */
async function runOut(id: string) {
  for (let guard = 0; guard < 10; guard++) {
    const open = (await matches(id)).filter(m => m.status !== 'done'); if (!open.length) break;
    for (const m of open) await win(m.id, m.p0);
  }
  const all = await matches(id); return all.filter(m => m.result_reason !== 'bye').at(-1)!;
}

describe('prizes', () => {
  it('4 players: champion, runner-up and both semi losers get the configured amounts; a prize row exists for each', async () => {
    const id = await started(4, 4); const before = new Map<string, any>();
    for (const e of await entries(id)) before.set(e.player_id, await wallet(e.player_id));
    const fin = await runOut(id);
    expect((await tour(id)).status).toBe('finished'); expect((await tour(id)).champion_player_id).toBe(fin.p0);
    const r1 = (await matches(id)).filter(m => m.round === 1), semiLosers = r1.map(m => m.p1);
    const got = await prizes(id), by = (pid: string) => got.find(p => p.player_id === pid)!;
    expect(by(fin.p0)).toMatchObject({ place: 1, points: 1000, coin: 5 }); expect(by(fin.p1)).toMatchObject({ place: 2, points: 500, coin: 0 });
    for (const l of semiLosers.filter(p => p !== fin.p1)) expect(by(l)).toMatchObject({ place: 3, points: 200 });
    expect(got).toHaveLength(4);
    expect(await wallet(fin.p0)).toEqual({ points: before.get(fin.p0).points + 1000, vrcoin: before.get(fin.p0).vrcoin + 5 });
    expect((await wallet(fin.p1)).points).toBe(before.get(fin.p1).points + 500);
    expect((await ledger(fin.p0, id))[0]).toMatchObject({ kind: 'tournament', points: 1000, vrcoin: 5, ref: id });
    const places = new Map((await entries(id)).map(e => [e.player_id, e.final_place]));
    expect(places.get(fin.p0)).toBe(1); expect(places.get(fin.p1)).toBe(2);
  });

  it('6 players: round-2 loser gets the semi prize, round-1 losers get participation', async () => {
    const id = await started(6, 6); const fin = await runOut(id); const all = await matches(id);
    const r1Losers = all.filter(m => m.round === 1).map(m => m.p1), semi = all.filter(m => m.round === 2 && m.result_reason !== 'bye')[0].p1;
    const got = await prizes(id), by = (pid: string) => got.find(p => p.player_id === pid)!;
    expect(by(semi)).toMatchObject({ place: 3, points: 200 });
    for (const l of r1Losers.filter(p => p !== semi && p !== fin.p1)) expect(by(l)).toMatchObject({ place: 4, points: 50 });
    expect(by(fin.p0).place).toBe(1); expect(by(fin.p1).place).toBe(2); expect(got).toHaveLength(6);
  });

  it('zero-amount prizes create no ledger row (but the place is still recorded)', async () => {
    const id = await started(4, 4, { first: { points: 0, coin: 0 }, second: { points: 0, coin: 0 }, semi: { points: 0, coin: 0 }, participation: { points: 0, coin: 0 } });
    const fin = await runOut(id);
    expect((await prizes(id)).find(p => p.player_id === fin.p0)).toMatchObject({ place: 1, points: 0, coin: 0 });
    expect(await ledger(fin.p0, id)).toHaveLength(0);
  });

  it('payPrizes called twice pays once', async () => {
    const id = await started(4, 4); const fin = await runOut(id), after = await wallet(fin.p0);
    await w.db.transaction((tx: any) => payPrizes(tx, id)); await w.db.transaction((tx: any) => payPrizes(tx, id));
    expect(await wallet(fin.p0)).toEqual(after); expect(await ledger(fin.p0, id)).toHaveLength(1); expect(await prizes(id)).toHaveLength(4);
  });

  it('settling the final twice pays once', async () => {
    const id = await started(4, 4); const fin = await runOut(id), after = await wallet(fin.p0);
    await win(fin.id, fin.p0); await win(fin.id, fin.p1);   // the final is already decided: both are no-ops
    expect(await wallet(fin.p0)).toEqual(after); expect((await tour(id)).champion_player_id).toBe(fin.p0); expect(await ledger(fin.p0, id)).toHaveLength(1);
  });

  it('payPrizes does nothing for a tournament that has not finished', async () => {
    const id = await started(4, 4);
    await w.db.transaction((tx: any) => payPrizes(tx, id));
    expect(await prizes(id)).toHaveLength(0);
  });

  it('a player whose only match was a bye gets no participation prize', async () => {
    const id = await started(4, 4); const [P0, P1, P2, P3] = w.players.slice(0, 4).map(p => p.id);
    await w.db.query(`DELETE FROM tournament_matches WHERE tournament_id=$1`, [id]);
    await w.db.query(`INSERT INTO tournament_matches(tournament_id,round,slot,best_of,p0,p1,status,winner_player_id,result_reason) VALUES ($1,1,0,3,$2,NULL,'done',$2,'bye'), ($1,2,0,3,$3,$4,'done',$3,'played')`, [id, P2, P0, P1]);
    await w.db.query(`UPDATE tournaments SET status='finished', champion_player_id=$2, rounds=2 WHERE id=$1`, [id, P0]);
    await w.db.transaction((tx: any) => payPrizes(tx, id));
    const got = await prizes(id);
    expect(got.map(p => [p.player_id, p.place]).sort()).toEqual([[P0, 1], [P1, 2]].sort());
    expect(got.find(p => p.player_id === P2 || p.player_id === P3)).toBeUndefined();
  });

  it('a disqualified or removed player gets no prize', async () => {
    const id = await started(6, 6); const m1 = (await matches(id))[0];
    await w.db.query(`UPDATE tournament_entries SET status='dq' WHERE tournament_id=$1 AND player_id=$2`, [id, m1.p1]);
    await win(m1.id, m1.p0); await runOut(id);
    expect((await prizes(id)).find(p => p.player_id === m1.p1)).toBeUndefined();
  });

  it('the profile shows the trophy for the champion only', async () => {
    const id = await started(4, 4); const fin = await runOut(id);
    const champ = w.players.find(p => p.id === fin.p0)!, runner = w.players.find(p => p.id === fin.p1)!;
    expect((await w.eco.me(champ.key)).trophies.filter((t: any) => t.tournamentId === id)).toEqual([{ tournamentId: id, name: 'Cup', place: 1 }]);
    expect((await w.eco.me(runner.key)).trophies.filter((t: any) => t.tournamentId === id)).toEqual([]);
  });

  it('ledger rows are kind tournament: not counted by the story daily cap, and no pvp_matches row exists', async () => {
    const id = await started(4, 4); const fin = await runOut(id);
    expect(await dailyUsed(w.db as any, fin.p0)).toBe(0);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM pvp_matches`)).rows[0].c).toBe(0);
    expect((await ledger(fin.p0, id))[0].kind).toBe('tournament');
  });
});
