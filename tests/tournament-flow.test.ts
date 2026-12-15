import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, openTournament, checkInAll, type TWorld } from './helpers/tournament-world';
import { drawRound } from '../src/server/tournament-flow';
import { pairRound } from '../src/engine/tournament-pairing';

let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(10); }, 120_000);

const matches = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id])).rows;
const entry = async (id: string, pid: string) => (await w.db.query<any>(`SELECT * FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2`, [id, pid])).rows[0];
/** Starts a tournament of `size` with the first `n` world players checked in. */
async function started(size: number, n: number, opts: any = {}) {
  const id = await openTournament(w, size, 'checkin'); await checkInAll(w, id, n);
  const r = await w.ta.start(w.admin, id, opts); return { id, r };
}
/** Test stand-in for completeMatch (Task 7): p0 wins every open match of the current round. */
async function finishRound(id: string) {
  for (const m of (await matches(id)).filter(m => m.status !== 'done')) {
    await w.db.query(`UPDATE tournament_matches SET status='done', winner_player_id=p0, result_reason='played' WHERE id=$1`, [m.id]);
    await w.db.query(`UPDATE tournament_entries SET status='eliminated' WHERE tournament_id=$1 AND player_id=$2`, [id, m.p1]);
  }
}
const draw = (id: string, rnd?: (n: number) => number) => w.db.transaction((tx: any) => drawRound(tx, id, rnd));

describe('tournament start and round drawing', () => {
  it('start refuses fewer than 4 players', async () => {
    const id = await openTournament(w, 4, 'checkin'); await checkInAll(w, id, 3);
    await expect(w.ta.start(w.admin, id, {})).rejects.toMatchObject({ code: 422 });
  });
  it('start refuses a count that is not an allowed size, and accepts it after the admin drops a player', async () => {
    const id = await openTournament(w, 8, 'checkin'); await checkInAll(w, id, 7);
    await expect(w.ta.start(w.admin, id, {})).rejects.toThrow('4/6/8');
    expect(await w.ta.start(w.admin, id, { drop: [w.players[6].id] })).toEqual({ players: 6, rounds: 3 });
    expect((await entry(id, w.players[6].id)).status).toBe('removed');
  });
  it('start with 6 draws round 1: 3 matches, no bye, rounds 3, best of 1', async () => {
    const { id, r } = await started(6, 6);
    expect(r).toEqual({ players: 6, rounds: 3 });
    const m = await matches(id);
    expect(m).toHaveLength(3); expect(m.every(x => x.round === 1 && x.best_of === 1 && x.status === 'prep' && x.p1 && x.prep_deadline)).toBe(true);
    expect(new Set(m.flatMap(x => [x.p0, x.p1])).size).toBe(6);
    const t = (await w.ta.get(w.admin, id)).tournament;
    expect(t.status).toBe('running'); expect(t.current_round).toBe(1); expect(t.started_at).not.toBeNull();
    expect((await entry(id, w.players[0].id)).status).toBe('active');
  });
  it('start with 4: round 1 is already best of 3', async () => {
    const { id } = await started(4, 4);
    expect((await matches(id)).every(m => m.best_of === 3)).toBe(true);
  });
  it('players who did not check in are removed at start', async () => {
    const id = await openTournament(w, 6, 'checkin'); await checkInAll(w, id, 4);
    await w.tour.register(w.players[4].key, id);
    await w.ta.start(w.admin, id, {});
    expect((await entry(id, w.players[4].id)).status).toBe('removed');
  });
  it('the prep deadline follows prepSeconds', async () => {
    const id = await openTournament(w, 4, 'checkin', { prepSeconds: 120 }); await checkInAll(w, id, 4);
    await w.ta.start(w.admin, id, {});
    const m = (await w.db.query<any>(`SELECT extract(epoch FROM (prep_deadline - now()))::int s FROM tournament_matches WHERE tournament_id=$1 LIMIT 1`, [id])).rows[0];
    expect(m.s).toBeGreaterThan(110); expect(m.s).toBeLessThanOrEqual(120);
  });
  it('drawRound after round 1 (6 players): 3 winners → 1 match + 1 bye', async () => {
    const { id } = await started(6, 6); await finishRound(id);
    expect(await draw(id)).toEqual({ finished: false });
    const r2 = (await matches(id)).filter(m => m.round === 2);
    expect(r2).toHaveLength(2);
    const bye = r2.find(m => m.result_reason === 'bye')!, real = r2.find(m => m.result_reason !== 'bye')!;
    expect(bye.status).toBe('done'); expect(bye.p1).toBeNull(); expect(bye.winner_player_id).toBe(bye.p0);
    expect(real.best_of).toBe(3); expect(real.p1).not.toBeNull();
    expect((await entry(id, bye.p0)).had_bye).toBe(true);
    expect((await w.ta.get(w.admin, id)).tournament.current_round).toBe(2);
  });
  it('the second bye goes to someone else (10 players)', async () => {
    const { id } = await started(10, 10); await finishRound(id);
    await draw(id); // round 2: 5 players → 2 matches + bye
    const bye2 = (await matches(id)).find(m => m.round === 2 && m.result_reason === 'bye')!.p0;
    await finishRound(id); // 2 real matches done
    await draw(id); // round 3: 3 players → 1 match + bye
    const bye3 = (await matches(id)).find(m => m.round === 3 && m.result_reason === 'bye')!.p0;
    expect(bye3).not.toBe(bye2);
  });
  it('drawRound with one active player finishes the tournament with that champion', async () => {
    const { id } = await started(4, 4);
    await w.db.query(`UPDATE tournament_entries SET status='eliminated' WHERE tournament_id=$1 AND player_id<>$2`, [id, w.players[2].id]);
    expect(await draw(id)).toEqual({ finished: true });
    const t = (await w.ta.get(w.admin, id)).tournament;
    expect(t.status).toBe('finished'); expect(t.champion_player_id).toBe(w.players[2].id); expect(t.finished_at).not.toBeNull();
    expect((await entry(id, w.players[2].id)).status).toBe('winner');
  });
  it('best of follows the players left, not the starting size (dropouts)', async () => {
    const { id } = await started(8, 8); await finishRound(id);
    await w.db.query(`UPDATE tournament_entries SET status='eliminated' WHERE tournament_id=$1 AND player_id IN (SELECT player_id FROM tournament_entries WHERE tournament_id=$1 AND status='active' ORDER BY player_id LIMIT 2)`, [id]);
    await draw(id); // 2 players left → final → best of 3
    expect((await matches(id)).filter(m => m.round === 2).every(m => m.best_of === 3)).toBe(true);
  });
  it('config is frozen after start', async () => {
    const { id } = await started(4, 4);
    await expect(w.ta.update(w.admin, id, { name: 'x' })).rejects.toMatchObject({ code: 409 });
  });
  it('start draws deterministically with an injected rnd', async () => {
    const id = await openTournament(w, 6, 'checkin'); await checkInAll(w, id, 6);
    await w.ta.start(w.admin, id, { rnd: () => 0 });
    const ids = (await w.db.query<any>(`SELECT player_id FROM tournament_entries WHERE tournament_id=$1 ORDER BY registered_at, player_id`, [id])).rows.map(r => r.player_id);
    const want = pairRound(ids, new Set(), () => 0).pairs;
    expect((await matches(id)).map(m => [m.p0, m.p1])).toEqual(want);
  });
});

describe('tournament start guards', () => {
  it('start is refused (409) unless check-in is open, and 404 for an unknown id', async () => {
    const id = await openTournament(w, 4, 'registration');
    await expect(w.ta.start(w.admin, id, {})).rejects.toMatchObject({ code: 409 });
    await expect(w.ta.start(w.admin, '00000000-0000-0000-0000-000000000000', {})).rejects.toMatchObject({ code: 404 });
  });
});
