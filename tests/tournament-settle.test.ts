import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, openTournament, checkInAll, type TWorld } from './helpers/tournament-world';

let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(8); }, 120_000);

const keyOf = (pid: string) => w.players.find(p => p.id === pid)!.key;
const matches = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id])).rows;
const mrow = async (mid: string) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE id=$1`, [mid])).rows[0];
const room = async (code: string) => (await w.db.query<any>(`SELECT * FROM play_rooms WHERE code=$1`, [code])).rows[0];
const tour = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournaments WHERE id=$1`, [id])).rows[0];
const entry = async (id: string, pid: string) => (await w.db.query<any>(`SELECT * FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2`, [id, pid])).rows[0];
async function started(size: number, n: number, cfg: any = {}) {
  const id = await openTournament(w, size, 'checkin', cfg); await checkInAll(w, id, n); await w.ta.start(w.admin, id, {}); return id;
}
const bothReady = async (id: string, m: any) => { await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id); };
/** Ends the running game of the match: the player in the other seat leaves, so `winnerSeat` wins. */
async function finishGame(mid: string, winnerSeat: 0 | 1) {
  const m = await mrow(mid), r = await room(m.room_code);
  await w.rooms.leave(m.room_code, r.tokens[1 - winnerSeat]);
}
/** Plays a whole match: each entry is the winning seat of one game (both press Ready before every game). */
async function play(id: string, mid: string, seats: (0 | 1)[]) {
  for (const s of seats) { await bothReady(id, await mrow(mid)); await finishGame(mid, s); }
}

describe('settle hook', () => {
  it('Bo1 win completes the match, advances the winner and eliminates the loser', async () => {
    const id = await started(6, 6); const m = (await matches(id))[0];
    expect(m.best_of).toBe(1);
    await play(id, m.id, [0]);
    const d = await mrow(m.id);
    expect(d).toMatchObject({ status: 'done', winner_player_id: m.p0, result_reason: 'played' });
    expect(d.games).toHaveLength(1); expect(d.games[0]).toMatchObject({ gameNo: 1, winnerSeat: 0 }); expect(d.wins).toEqual([1, 0]);
    expect((await entry(id, m.p0)).status).toBe('active'); expect((await entry(id, m.p1)).status).toBe('eliminated');
  });

  it('a tournament game writes no pvp_matches row, no ledger entry and no PvP points', async () => {
    const id = await started(6, 6); const m = (await matches(id))[0];
    const before = (await w.db.query<any>(`SELECT id, points, vrcoin FROM players WHERE id IN ($1,$2) ORDER BY id`, [m.p0, m.p1])).rows;
    const pvp0 = (await w.db.query<any>(`SELECT count(*)::int c FROM pvp_matches`)).rows[0].c, led0 = (await w.db.query<any>(`SELECT count(*)::int c FROM economy_ledger`)).rows[0].c;
    await play(id, m.id, [1]);
    const after = (await w.db.query<any>(`SELECT id, points, vrcoin FROM players WHERE id IN ($1,$2) ORDER BY id`, [m.p0, m.p1])).rows;
    expect(after).toEqual(before);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM pvp_matches`)).rows[0].c).toBe(pvp0);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM economy_ledger`)).rows[0].c).toBe(led0);
  });

  it('a finished tournament room cannot be rematched (that would settle as a normal PvP game)', async () => {
    const id = await started(6, 6); const m = (await matches(id))[0];
    await play(id, m.id, [0]);
    const r = await room((await mrow(m.id)).room_code);
    await expect(w.rooms.rematch((await mrow(m.id)).room_code, r.tokens[0], true)).rejects.toMatchObject({ code: 409 });
  });
});

describe('Bo3', () => {
  it('1-0 opens the between-game window: prep, game 2, nobody ready, deadline about betweenGameSeconds away', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    expect(m.best_of).toBe(3);
    await play(id, m.id, [0]);
    const d = await mrow(m.id);
    expect(d).toMatchObject({ status: 'prep', game_no: 2, ready: [false, false], wins: [1, 0], result_reason: null });
    const s = (await w.db.query<any>(`SELECT extract(epoch FROM (prep_deadline - now()))::int s FROM tournament_matches WHERE id=$1`, [m.id])).rows[0].s;
    expect(s).toBeGreaterThan(50); expect(s).toBeLessThanOrEqual(60);
    expect((await entry(id, m.p1)).status).toBe('active');
  });

  it('the next game starts after both press Ready: same room and tokens, the previous loser moves first', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await play(id, m.id, [0]);
    const before = await room((await mrow(m.id)).room_code);
    await bothReady(id, await mrow(m.id));
    const d = await mrow(m.id), after = await room(d.room_code);
    expect(d).toMatchObject({ status: 'playing', game_no: 2, room_code: before.code });
    expect(after.status).toBe('playing'); expect(after.tokens).toEqual(before.tokens); expect(after.profiles).toEqual(before.profiles);
    expect(after.state.active).toBe(1);   // seat 1 lost game 1
    expect(after.state.winner).toBeNull(); expect(after.meta.tournament).toMatchObject({ tid: id, matchId: m.id, gameNo: 2 });
    expect(after.meta.rewarded).toBeFalsy(); expect(after.version).toBeGreaterThan(before.version);
    const a = await w.tour.myMatch(keyOf(m.p1), id); expect(a).toMatchObject({ code: before.code, token: before.tokens[1], seat: 1, gameNo: 2, wins: [1, 0] });
  });

  it('a deck changed in the between-game window is the deck used for the next game', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await play(id, m.id, [0]);
    await w.tour.setDeck(keyOf(m.p1), id, w.deck, w.evo40.slice(0, 2));
    await bothReady(id, await mrow(m.id));
    const r = await room((await mrow(m.id)).room_code);
    expect(r.state.players[1].extra.map((c: any) => c.id ?? c)).toEqual(w.evo40.slice(0, 2));
  });

  it('2-0 finishes the match without a third game', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await play(id, m.id, [0, 0]);
    const d = await mrow(m.id);
    expect(d).toMatchObject({ status: 'done', winner_player_id: m.p0, result_reason: 'played', wins: [2, 0] }); expect(d.games).toHaveLength(2);
    expect((await entry(id, m.p1)).status).toBe('eliminated');
  });

  it('a player who is not ready when the between-game window ends loses that game only', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await play(id, m.id, [0]);   // 1-0
    await w.tour.ready(keyOf(m.p1), id);   // p1 ready, p0 (the leader) is absent
    await w.db.query(`UPDATE tournament_matches SET prep_deadline = now() - interval '6 seconds' WHERE id=$1`, [m.id]);
    await w.tour.tick(id);
    const d = await mrow(m.id);
    expect(d).toMatchObject({ status: 'prep', game_no: 3, wins: [1, 1], ready: [false, false] });
    expect(d.games[1]).toMatchObject({ gameNo: 2, winnerSeat: 1, reason: 'walkover' });
    expect((await entry(id, m.p0)).status).toBe('active');
  });

  it('missing the window twice ends the match (0-1 → 0-2)', async () => {
    const id = await started(4, 4); const m = (await matches(id))[0];
    await play(id, m.id, [0]);   // p1 lost game 1
    await w.tour.ready(keyOf(m.p0), id);   // p0 ready, p1 absent
    await w.db.query(`UPDATE tournament_matches SET prep_deadline = now() - interval '6 seconds' WHERE id=$1`, [m.id]);
    await w.tour.tick(id);
    expect(await mrow(m.id)).toMatchObject({ status: 'done', winner_player_id: m.p0, result_reason: 'walkover', wins: [2, 0] });
    expect((await entry(id, m.p1)).status).toBe('eliminated');
  });

  it('betweenGameSeconds 0: the next game starts at once and a deck change is refused', async () => {
    const id = await started(4, 4, { betweenGameSeconds: 0 }); const m = (await matches(id))[0];
    await play(id, m.id, [0]);
    expect(await mrow(m.id)).toMatchObject({ status: 'prep', game_no: 2, ready: [true, true] });
    await expect(w.tour.setDeck(keyOf(m.p1), id, w.deck, [])).rejects.toMatchObject({ code: 409 });
    await w.tour.tick(id);
    const d = await mrow(m.id); expect(d.status).toBe('playing'); expect(d.game_no).toBe(2);
    expect((await room(d.room_code)).status).toBe('playing');
  });

  it('a Bo3 final decided 2-1 marks the champion and records the places (default prizes are zero, so no money moves)', async () => {
    const id = await started(4, 4);
    const [a, b] = await matches(id);
    await play(id, a.id, [0, 0]); await play(id, b.id, [0, 0]);
    const fin = (await matches(id)).find(m => m.round === 2)!;
    expect(fin.best_of).toBe(3);
    await play(id, fin.id, [1, 0, 0]);   // 2-1 for seat 0 → p0 of the final
    const t = await tour(id);
    expect(t).toMatchObject({ status: 'finished', champion_player_id: fin.p0 });
    expect((await mrow(fin.id)).games).toHaveLength(3);
    expect((await w.db.query<any>(`SELECT place FROM tournament_prizes WHERE tournament_id=$1 AND player_id=$2`, [id, fin.p0])).rows[0].place).toBe(1);
    expect((await entry(id, fin.p0)).status).toBe('winner');
  });
});
