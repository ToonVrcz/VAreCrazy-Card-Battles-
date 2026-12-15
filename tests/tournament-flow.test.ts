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

describe('prep and ready', () => {
  const keyOf = (pid: string) => w.players.find(p => p.id === pid)!.key;
  const match = async (id: string, round = 1, slot = 0) => (await matches(id)).find(m => m.round === round && m.slot === slot)!;
  const room = async (code: string) => (await w.db.query<any>(`SELECT * FROM play_rooms WHERE code=$1`, [code])).rows[0];
  const expire = (mid: string) => w.db.query(`UPDATE tournament_matches SET prep_deadline = now() - interval '6 seconds' WHERE id=$1`, [mid]);
  const sixP = async (evo: string[] = []) => {
    const id = await openTournament(w, 6, 'checkin'); await checkInAll(w, id, 6, evo); await w.ta.start(w.admin, id, {}); return id;
  };

  it('ready by one player does not start; ready by both creates exactly one public room with both profiles', async () => {
    const id = await sixP(); const m = await match(id);
    expect(await w.tour.ready(keyOf(m.p0), id)).toEqual({ ok: true, started: false });
    let cur = await match(id); expect(cur.status).toBe('prep'); expect(cur.room_code).toBeNull(); expect(cur.ready).toEqual([true, false]);
    expect(await w.tour.ready(keyOf(m.p1), id)).toEqual({ ok: true, started: true });
    cur = await match(id); expect(cur.status).toBe('playing'); expect(cur.room_code).toMatch(/^[A-Z0-9]{5}$/);
    const r = await room(cur.room_code);
    expect(r.is_public).toBe(true); expect(r.status).toBe('playing'); expect(r.profiles).toEqual([m.p0, m.p1]);
    expect(r.meta.tournament).toMatchObject({ tid: id, matchId: m.id, gameNo: 1 });
    expect(r.tokens[0]).toBeTruthy(); expect(r.tokens[1]).toBeTruthy(); expect(r.tokens[0]).not.toBe(r.tokens[1]);
  });

  it('both players press ready at the same time → one room, same code for both', async () => {
    const id = await sixP(); const m = await match(id);
    await Promise.all([w.tour.ready(keyOf(m.p0), id), w.tour.ready(keyOf(m.p1), id)]);
    const cur = await match(id); expect(cur.room_code).toBeTruthy();
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM play_rooms WHERE meta->'tournament'->>'matchId'=$1`, [m.id])).rows[0].c).toBe(1);
    const a = await w.tour.myMatch(keyOf(m.p0), id), b = await w.tour.myMatch(keyOf(m.p1), id);
    expect(a.code).toBe(cur.room_code); expect(b.code).toBe(cur.room_code); expect([a.seat, b.seat]).toEqual([0, 1]);
  });

  it('a second ready press by the same player changes nothing', async () => {
    const id = await sixP(); const m = await match(id);
    await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p0), id);
    expect((await match(id)).ready).toEqual([true, false]);
  });

  it('myMatch returns the same code and token twice and from a fresh Tournaments instance', async () => {
    const id = await sixP(); const m = await match(id);
    const before = await w.tour.myMatch(keyOf(m.p0), id);
    expect(before).toMatchObject({ status: 'prep', code: null, token: null, seat: null, round: 1, bestOf: 1, gameNo: 1, ready: [false, false] });
    expect(before.opponent).toBe(w.players.find(p => p.id === m.p1)!.name);
    await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id);
    const a = await w.tour.myMatch(keyOf(m.p1), id), b = await w.tour.myMatch(keyOf(m.p1), id);
    const { Tournaments } = await import('../src/server/tournament');
    const c = await new Tournaments(w.svc).myMatch(keyOf(m.p1), id);
    expect(a.code).toBeTruthy(); expect(a.token).toBeTruthy(); expect(a.seat).toBe(1);
    expect(b).toEqual(a); expect(c).toEqual(a);
    expect(a.token).toBe((await room(a.code!)).tokens[1]);
  });

  it('myMatch of a stranger is 404', async () => {
    const id = await openTournament(w, 4, 'checkin'); await checkInAll(w, id, 4); await w.ta.start(w.admin, id, {});
    await expect(w.tour.myMatch(w.players[9].key, id)).rejects.toMatchObject({ code: 404 });
  });

  it('setDeck in prep is accepted; a Lv.70 evolution card is refused; once the game started setDeck is refused', async () => {
    const id = await sixP(); const m = await match(id), k = keyOf(m.p0);
    await w.tour.setDeck(k, id, w.deck, w.evo40.slice(0, 2));
    expect((await w.db.query<any>(`SELECT evo FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2`, [id, m.p0])).rows[0].evo).toEqual(w.evo40.slice(0, 2));
    await expect(w.tour.setDeck(k, id, w.deck, [w.evo70[0]])).rejects.toMatchObject({ code: 400 });
    await w.tour.ready(k, id); await w.tour.ready(keyOf(m.p1), id);
    await expect(w.tour.setDeck(k, id, w.deck, [])).rejects.toMatchObject({ code: 409 });
  });

  it('changing the deck in prep clears that player ready flag', async () => {
    const id = await sixP(); const m = await match(id), k = keyOf(m.p0);
    await w.tour.ready(k, id); await w.tour.setDeck(k, id, w.deck, []);
    expect((await match(id)).ready).toEqual([false, false]);
  });

  it('ready is refused (400) when the saved deck is no longer legal', async () => {
    const id = await sixP(w.evo40.slice(0, 1)); const m = await match(id);
    await w.db.query(`DELETE FROM player_cards WHERE player_id=$1 AND card_id=$2`, [m.p0, w.evo40[0]]);
    await expect(w.tour.ready(keyOf(m.p0), id)).rejects.toMatchObject({ code: 400 });
    expect((await match(id)).ready).toEqual([false, false]);
  });

  it('tick before deadline+grace changes nothing; after it the player who did not ready loses by walkover', async () => {
    const id = await sixP(); const m = await match(id);
    await w.tour.ready(keyOf(m.p1), id);
    await w.db.query(`UPDATE tournament_matches SET prep_deadline = now() - interval '2 seconds' WHERE id=$1`, [m.id]);   // inside the 5 s grace
    await w.tour.tick(id); expect((await match(id)).status).toBe('prep');
    await expire(m.id); await w.tour.tick(id);
    const cur = await match(id);
    expect(cur).toMatchObject({ status: 'done', winner_player_id: m.p1, result_reason: 'walkover' });
    expect((await entry(id, m.p0)).status).toBe('eliminated'); expect((await entry(id, m.p1)).status).toBe('active');
  });

  it('tick with neither ready: the player who checked in first advances', async () => {
    const id = await sixP(); const m = await match(id);
    await w.db.query(`UPDATE tournament_entries SET checked_in_at = now() + interval '1 hour' WHERE tournament_id=$1 AND player_id=$2`, [id, m.p0]);
    await expire(m.id); await w.tour.tick(id);
    expect(await match(id)).toMatchObject({ status: 'done', winner_player_id: m.p1, result_reason: 'walkover' });
  });

  it('tick when both are ready but the room was not made creates it', async () => {
    const id = await sixP(); const m = await match(id);
    await w.db.query(`UPDATE tournament_matches SET ready='{t,t}' WHERE id=$1`, [m.id]); await expire(m.id);
    await w.tour.tick(id);
    const cur = await match(id); expect(cur.status).toBe('playing'); expect(cur.room_code).toBeTruthy();
  });

  it('when every round-1 match is done, tick draws round 2 automatically', async () => {
    const id = await sixP();
    for (const m of (await matches(id))) await expire(m.id);
    await w.tour.tick(id);
    const all = await matches(id);
    expect(all.filter(m => m.round === 1).every(m => m.status === 'done')).toBe(true);
    expect(all.filter(m => m.round === 2)).toHaveLength(2);   // 3 winners → 1 match + 1 bye
    expect((await w.ta.get(w.admin, id)).tournament.current_round).toBe(2);
  });

  it('tick draws round 2 only once even if called twice', async () => {
    const id = await sixP();
    for (const m of (await matches(id))) await expire(m.id);
    await Promise.all([w.tour.tick(id), w.tour.tick(id)]);
    expect((await matches(id)).filter(m => m.round === 2)).toHaveLength(2);
  });

  it('the tournament room keeps an empty evolution deck empty (no auto fill)', async () => {
    const id = await sixP([]); const m = await match(id);
    await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id);
    const r = await room((await match(id)).room_code);
    for (const s of [0, 1]) expect(r.state.players[s].extra).toHaveLength(0);
  });

  it('a normal (non-tournament) room with no evolution deck still gets the auto fill', async () => {
    const c = await w.rooms.create(w.deck, undefined, w.players[0].key, { name: 'x', public: false });
    const j = await w.rooms.join(c.code, w.deck, undefined, w.players[1].key);
    await w.rooms.ready(c.code, j.token, true);
    await w.rooms.start(c.code, c.token);
    const r = await room(c.code);
    const n = (r.state.players[0].extra).length;
    expect(n).toBeGreaterThan(0);
  });
});
