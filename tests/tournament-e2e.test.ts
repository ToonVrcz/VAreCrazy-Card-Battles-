import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, openTournament, checkInAll, type TWorld } from './helpers/tournament-world';

let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(10); }, 120_000);

const keyOf = (pid: string) => w.players.find(p => p.id === pid)!.key;
const q = async (sql: string, a: unknown[] = []) => (await w.db.query<any>(sql, a)).rows;
const seeded = (seed: number) => { let a = seed >>> 0; return (n: number) => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); }; };
const PRIZES = { first: { points: 1000, coin: 5 }, second: { points: 500, coin: 0 }, semi: { points: 200, coin: 0 }, participation: { points: 50, coin: 0 } };

/** Plays every open match of a running tournament to the end (both press Ready, a seeded seat wins each game, the loser leaves). */
async function playAll(id: string, rnd: (n: number) => number) {
  for (let guard = 0; guard < 200; guard++) {
    const [t] = await q(`SELECT status FROM tournaments WHERE id=$1`, [id]);
    if (t.status !== 'running') return;
    const open = await q(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND status<>'done' ORDER BY round, slot`, [id]);
    if (!open.length) { await w.tour.tick(id); continue; }
    for (const m of open) {
      while ((await q(`SELECT status FROM tournament_matches WHERE id=$1`, [m.id]))[0].status !== 'done') {
        const cur = (await q(`SELECT * FROM tournament_matches WHERE id=$1`, [m.id]))[0];
        await w.tour.ready(keyOf(cur.p0), id); await w.tour.ready(keyOf(cur.p1), id);
        const live = (await q(`SELECT * FROM tournament_matches WHERE id=$1`, [m.id]))[0];
        const room = (await q(`SELECT tokens FROM play_rooms WHERE code=$1`, [live.room_code]))[0];
        await w.rooms.leave(live.room_code, room.tokens[1 - rnd(2)]);
      }
    }
    await w.tour.tick(id);
  }
  throw new Error('tournament did not finish');
}

/** `fixed` = friendly room with a fixed bracket: every BYE is in round 1, one for each empty place of the power-of-two bracket. */
async function checks(id: string, n: number, prized: boolean, fixed = false) {
  const [t] = await q(`SELECT * FROM tournaments WHERE id=$1`, [id]);
  expect(t.status).toBe('finished'); expect(t.champion_player_id).toBeTruthy();
  const ms = await q(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id]);
  expect(ms.every(m => m.status === 'done')).toBe(true);
  for (const r of new Set(ms.map(m => m.round))) {
    const inRound = ms.filter(m => m.round === r), ps = inRound.flatMap(m => [m.p0, m.p1]).filter(Boolean);
    expect(new Set(ps).size).toBe(ps.length);                                              // nobody twice in a round
    expect(inRound.filter(m => m.result_reason === 'bye').length).toBeLessThanOrEqual(fixed ? (r === 1 ? 2 ** Math.ceil(Math.log2(n)) - n : 0) : 1);   // random draw: one per round at most
  }
  const byes = new Map<string, number>(); for (const m of ms.filter(m => m.result_reason === 'bye')) byes.set(m.winner_player_id, (byes.get(m.winner_player_id) ?? 0) + 1);
  expect(Math.max(0, ...byes.values())).toBeLessThanOrEqual(1);                              // nobody got a second bye
  expect((await q(`SELECT count(*)::int c FROM pvp_matches`))[0].c).toBe(0);
  const prizes = await q(`SELECT * FROM tournament_prizes WHERE tournament_id=$1`, [id]);
  if (!prized) { expect(prizes).toHaveLength(0); return; }
  expect(prizes).toHaveLength(n); expect(new Set(prizes.map(p => p.player_id)).size).toBe(n);   // paid once per player
  expect(prizes.find(p => p.place === 1)!.player_id).toBe(t.champion_player_id);
  return prizes;
}

describe('full tournaments finish through the service layer', () => {
  for (const n of [6, 8, 10]) {
    it(`${n} players: admin create/open/start → all matches played → one champion, prizes paid once`, async () => {
      const before = new Map((await q(`SELECT id, points, vrcoin FROM players`)).map(p => [p.id, p]));
      const id = await openTournament(w, n, 'checkin', { prizes: PRIZES }); await checkInAll(w, id, n);
      await w.ta.start(w.admin, id, {});
      await playAll(id, seeded(n * 7919));
      const prizes = (await checks(id, n, true))!;
      for (const p of prizes) {
        const [after] = await q(`SELECT points, vrcoin FROM players WHERE id=$1`, [p.player_id]), b = before.get(p.player_id)!;
        expect(after.points - b.points).toBe(p.points); expect(after.vrcoin - b.vrcoin).toBe(p.coin);   // only the prize moved the wallet
      }
      expect(prizes.reduce((s, p) => s + p.points, 0)).toBeGreaterThanOrEqual(1000 + 500);
    }, 240_000);
  }

  it('friendly room: host creates, everybody readies, host starts → plays through → champion, no prizes, wallets untouched', async () => {
    const before = await q(`SELECT id, points, vrcoin FROM players ORDER BY id`);
    const { id } = await w.tour.createFriendly(w.players[0].key, { name: 'ศึกเพื่อน', size: 6 });
    await w.tour.checkIn(w.players[0].key, id, w.deck, []);
    for (const p of w.players.slice(1, 6)) { await w.tour.register(p.key, id); await w.tour.checkIn(p.key, id, w.deck, []); }
    expect(await w.tour.hostStart(w.players[0].key, id)).toMatchObject({ players: 6, rounds: 3 });
    await playAll(id, seeded(4242));
    await checks(id, 6, false, true);
    expect(await q(`SELECT id, points, vrcoin FROM players ORDER BY id`)).toEqual(before);
  }, 240_000);
});
