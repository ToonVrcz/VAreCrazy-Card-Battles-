import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, openTournament, checkInAll, type TWorld } from './helpers/tournament-world';
import { completeMatch } from '../src/server/tournament-flow';

const viewer = { id: 'v', email: 'v@x.com', role: 'viewer' } as any;
let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(8); }, 120_000);

const keyOf = (pid: string) => w.players.find(p => p.id === pid)!.key;
const matches = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id])).rows;
const mrow = async (mid: string) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE id=$1`, [mid])).rows[0];
const room = async (code: string) => (await w.db.query<any>(`SELECT * FROM play_rooms WHERE code=$1`, [code])).rows[0];
const tour = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournaments WHERE id=$1`, [id])).rows[0];
const entry = async (id: string, pid: string) => (await w.db.query<any>(`SELECT * FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2`, [id, pid])).rows[0];
const win = (mid: string, pid: string) => w.db.transaction((tx: any) => completeMatch(tx, mid, pid, 'played'));
async function started(size: number, n: number, cfg: any = {}) {
  const id = await openTournament(w, size, 'checkin', cfg); await checkInAll(w, id, n); await w.ta.start(w.admin, id, {}); return id;
}
const openIn = async (id: string, round: number) => (await matches(id)).filter(m => m.round === round && m.status !== 'done');

describe('remove', () => {
  it('before the start the entry becomes removed and no longer counts', async () => {
    const id = await openTournament(w, 8, 'registration'); await w.tour.register(w.players[0].key, id); await w.tour.register(w.players[1].key, id);
    await w.ta.remove(w.admin, id, w.players[1].id);
    expect((await entry(id, w.players[1].id)).status).toBe('removed');
    expect((await w.tour.list()).tournaments.find(t => t.id === id)!.entries).toBe(1);
    await expect(w.tour.register(w.players[1].key, id)).rejects.toMatchObject({ code: 409 });
    await expect(w.ta.remove(w.admin, id, w.players[5].id)).rejects.toMatchObject({ code: 404 });
  });
  it('during a running tournament remove is the same as disqualify', async () => {
    const id = await started(6, 6); const m = (await matches(id))[0];
    await w.ta.remove(w.admin, id, m.p1);
    expect((await entry(id, m.p1)).status).toBe('dq'); expect(await mrow(m.id)).toMatchObject({ status: 'done', winner_player_id: m.p0, result_reason: 'dq' });
  });
});

describe('disqualify', () => {
  it('in prep gives the opponent the win, and the next round is drawn once the round is done', async () => {
    const id = await started(6, 6); const [a, b, c] = await matches(id);
    await win(b.id, b.p0); await win(c.id, c.p0);
    expect((await matches(id)).filter(m => m.round === 2)).toHaveLength(0);
    await w.ta.disqualify(w.admin, id, a.p0);
    expect(await mrow(a.id)).toMatchObject({ status: 'done', winner_player_id: a.p1, result_reason: 'dq' });
    expect((await entry(id, a.p0)).status).toBe('dq'); expect((await entry(id, a.p1)).status).toBe('active');
    const r2 = (await matches(id)).filter(m => m.round === 2); expect(r2).toHaveLength(2);
    expect(new Set(r2.flatMap(m => [m.p0, m.p1].filter(Boolean)))).toEqual(new Set([a.p1, b.p0, c.p0]));
  });
  it('a player with a bye in the current round is out of the next draw', async () => {
    const id = await started(6, 6);
    for (const m of await openIn(id, 1)) await win(m.id, m.p0);
    const bye = (await matches(id)).find(m => m.round === 2 && m.result_reason === 'bye')!, real = (await matches(id)).find(m => m.round === 2 && m.result_reason !== 'bye')!;
    await w.ta.disqualify(w.admin, id, bye.p0);
    expect((await entry(id, bye.p0)).status).toBe('dq');
    await win(real.id, real.p0);   // round 2 done → final: only one player is left
    const t = await tour(id); expect(t).toMatchObject({ status: 'finished', champion_player_id: real.p0 });
  });
  it('leaving one player finishes the tournament with that champion (two disqualified in turn)', async () => {
    const id = await started(6, 6);
    for (const m of await openIn(id, 1)) await win(m.id, m.p0);
    const real = (await matches(id)).find(m => m.round === 2 && m.result_reason !== 'bye')!, bye = (await matches(id)).find(m => m.round === 2 && m.result_reason === 'bye')!;
    await w.ta.disqualify(w.admin, id, real.p0);   // real.p1 advances → final real.p1 vs bye player
    const fin = (await matches(id)).find(m => m.round === 3)!;
    expect(new Set([fin.p0, fin.p1])).toEqual(new Set([real.p1, bye.p0]));
    await w.ta.disqualify(w.admin, id, real.p1);
    const t = await tour(id);
    expect(t).toMatchObject({ status: 'finished', champion_player_id: bye.p0 });
    expect((await entry(id, bye.p0)).status).toBe('winner');
    expect((await w.db.query<any>(`SELECT place FROM tournament_prizes WHERE tournament_id=$1 AND player_id=$2`, [id, bye.p0])).rows[0].place).toBe(1);
  });
  it('during a playing room the room is closed without settling a game, and the opponent wins the match', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id);
    const code = (await mrow(m.id)).room_code;
    await w.ta.disqualify(w.admin, id, m.p0);
    const d = await mrow(m.id), r = await room(code);
    expect(d).toMatchObject({ status: 'done', winner_player_id: m.p1, result_reason: 'dq' }); expect(d.games).toHaveLength(0);
    expect(r.status).toBe('finished'); expect(r.state.winner).toBe(1); expect(r.meta.rewarded).toBe(true);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM pvp_matches`)).rows[0].c).toBe(0);
  });
  it('an already eliminated player is only marked', async () => {
    const id = await started(6, 6); const m = (await matches(id))[0];
    await win(m.id, m.p0);
    await w.ta.disqualify(w.admin, id, m.p1);
    expect((await entry(id, m.p1)).status).toBe('dq'); expect(await mrow(m.id)).toMatchObject({ winner_player_id: m.p0, result_reason: 'played' });
  });
  it('refused when the tournament is not running', async () => {
    const id = await openTournament(w, 8, 'checkin'); await checkInAll(w, id, 2);
    await expect(w.ta.disqualify(w.admin, id, w.players[0].id)).rejects.toMatchObject({ code: 409 });
  });
});

describe('setResult, extend, cancel', () => {
  it('setResult by the admin completes the match, closes its room and advances the winner', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id);
    const code = (await mrow(m.id)).room_code;
    await w.ta.setResult(w.admin, m.id, m.p1);
    expect(await mrow(m.id)).toMatchObject({ status: 'done', winner_player_id: m.p1, result_reason: 'admin' });
    expect((await room(code)).status).toBe('finished'); expect((await room(code)).state.winner).toBe(1);
    expect((await entry(id, m.p0)).status).toBe('eliminated');
    await expect(w.ta.setResult(w.admin, m.id, m.p0)).rejects.toMatchObject({ code: 409 });
    await expect(w.ta.setResult(w.admin, (await matches(id))[1].id, w.players[7].id)).rejects.toMatchObject({ code: 400 });
  });
  it('extend moves prep_deadline by the given seconds and refuses 10 and 5000', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await w.ta.extend(w.admin, m.id, 120);
    const d = (await w.db.query<any>(`SELECT extract(epoch FROM (prep_deadline - $2::timestamptz))::int s FROM tournament_matches WHERE id=$1`, [m.id, m.prep_deadline])).rows[0].s;
    expect(d).toBe(120);
    await expect(w.ta.extend(w.admin, m.id, 10)).rejects.toMatchObject({ code: 422 });
    await expect(w.ta.extend(w.admin, m.id, 5000)).rejects.toMatchObject({ code: 422 });
    await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id);
    await expect(w.ta.extend(w.admin, m.id, 60)).rejects.toMatchObject({ code: 409 });
  });
  it('extend after the deadline passed counts from now, so the extra time is real', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await w.db.query(`UPDATE tournament_matches SET prep_deadline = now() - interval '3 seconds' WHERE id=$1`, [m.id]);
    await w.ta.extend(w.admin, m.id, 60);
    const s = (await w.db.query<any>(`SELECT extract(epoch FROM (prep_deadline - now()))::int s FROM tournament_matches WHERE id=$1`, [m.id])).rows[0].s;
    expect(s).toBeGreaterThan(50);
  });
  it('cancel stops everything: status cancelled, running rooms closed, no prizes, ready refused', async () => {
    const id = await started(4, 4, { prizes: { first: { points: 999, coin: 0 } } }); const [m1, m2] = await matches(id);
    await w.tour.ready(keyOf(m1.p0), id); await w.tour.ready(keyOf(m1.p1), id);
    const code = (await mrow(m1.id)).room_code;
    const before = (await w.db.query<any>(`SELECT points FROM players WHERE id=$1`, [m1.p0])).rows[0].points;
    await w.ta.cancel(w.admin, id);
    expect((await tour(id)).status).toBe('cancelled'); expect((await room(code)).status).toBe('finished');
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM tournament_prizes WHERE tournament_id=$1`, [id])).rows[0].c).toBe(0);
    expect((await w.db.query<any>(`SELECT points FROM players WHERE id=$1`, [m1.p0])).rows[0].points).toBe(before);
    await expect(w.tour.ready(keyOf(m2.p0), id)).rejects.toMatchObject({ code: 409 });
    await expect(w.ta.cancel(w.admin, id)).rejects.toMatchObject({ code: 409 });
  });
});

describe('live and entries', () => {
  it('live shows running matches with countdown, who is not ready and the room code', async () => {
    const id = await started(4, 4, { prepSeconds: 120 }); const [m1] = await matches(id);
    await w.tour.ready(keyOf(m1.p0), id);
    const l = await w.ta.live(w.admin, id);
    expect(l.tournament).toMatchObject({ id, status: 'running', round: 1 }); expect(l.matches).toHaveLength(2);
    const a = l.matches.find(m => m.id === m1.id)!;
    expect(a.secondsLeft).toBeGreaterThan(100); expect(a.secondsLeft).toBeLessThanOrEqual(120);
    expect(a.notReady).toEqual([w.players.find(p => p.id === m1.p1)!.name]); expect(a.roomCode).toBeNull(); expect(a.status).toBe('prep');
    await w.tour.ready(keyOf(m1.p1), id);
    const b = (await w.ta.live(w.admin, id)).matches.find(m => m.id === m1.id)!;
    expect(b.status).toBe('playing'); expect(b.roomCode).toBeTruthy(); expect(b.notReady).toEqual([]);
  });
  it('entries shows deckValid=false with a Thai reason after a card is removed from the pool', async () => {
    const id = await openTournament(w, 6, 'checkin'); await checkInAll(w, id, 2, w.evo40.slice(0, 1));
    expect((await w.ta.entries(w.admin, id)).every(e => e.deckValid && e.reason === null)).toBe(true);
    await w.db.query(`UPDATE cards SET status='archived' WHERE character_id=$1`, [w.evo40[0]]);
    try {
      const es = await w.ta.entries(w.admin, id);
      expect(es.every(e => !e.deckValid && typeof e.reason === 'string' && e.reason.length > 0)).toBe(true);
      expect(es[0]).toMatchObject({ playerId: w.players[0].id, name: w.players[0].name, status: 'checked_in' });
    } finally { await w.db.query(`UPDATE cards SET status='published' WHERE character_id=$1`, [w.evo40[0]]); }
  });
  it('entries of a player who has not checked in: no deck → not valid, reason says so', async () => {
    const id = await openTournament(w, 6, 'checkin'); await w.tour.register(w.players[3].key, id);
    const e = (await w.ta.entries(w.admin, id))[0]; expect(e.deckValid).toBe(false); expect(e.reason).toMatch(/เด็ค/);
  });
});

describe('permission', () => {
  it('every method needs the users permission and audits on success', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    const calls: Promise<unknown>[] = [w.ta.remove(viewer, id, m.p0), w.ta.disqualify(viewer, id, m.p0), w.ta.setResult(viewer, m.id, m.p0), w.ta.extend(viewer, m.id, 60), w.ta.cancel(viewer, id), w.ta.live(viewer, id), w.ta.entries(viewer, id)];
    for (const c of calls) await expect(c).rejects.toMatchObject({ code: 403 });
    expect((await mrow(m.id)).status).toBe('prep');
    await w.ta.extend(w.admin, m.id, 60);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM audit_log WHERE action='tournament.extend' AND entity_id=$1`, [id])).rows[0].c).toBeGreaterThan(0);
  });
});
