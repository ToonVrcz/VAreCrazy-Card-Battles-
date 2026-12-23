import { describe, it, expect, beforeAll } from 'vitest';
import { seedBracket, planBracket } from '../src/engine/tournament-pairing';
import { completeMatch } from '../src/server/tournament-flow';
import { tournamentWorld, type TWorld } from './helpers/tournament-world';

describe('fixed bracket seeding (friendly rooms, owner 2026-12-23)', () => {
  it('places every player once in a power-of-two bracket and no BYE meets a BYE', () => {
    for (let n = 4; n <= 32; n++) {
      const ids = Array.from({ length: n }, (_, i) => 'p' + i);
      const pairs = seedBracket(ids, () => 0);
      const size = 2 ** Math.ceil(Math.log2(n));
      expect(pairs.length).toBe(size / 2);
      expect(pairs.flat().filter(Boolean).sort()).toEqual([...ids].sort());
      expect(pairs.every(([a]) => a !== null)).toBe(true);
      expect(pairs.filter(([, b]) => b === null).length).toBe(size - n);
    }
  });
  it('shuffles with the given random source and leaves the input alone', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const x = seedBracket(ids, () => 0), y = seedBracket(ids, k => k - 1);
    expect(x).not.toEqual(y);
    expect(ids).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('friendly room with a fixed bracket', () => {
  let w: TWorld;
  beforeAll(async () => { w = await tournamentWorld(7); }, 120_000);
  const K = (i: number) => w.players[i].key;
  const matches = async (id: string, round: number) => (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND round=$2 ORDER BY slot`, [id, round])).rows;
  const win = async (m: any, pid: string = m.p0) => w.db.transaction((tx: any) => completeMatch(tx, m.id, pid, 'played'));
  const room = async (size: number, n: number) => {
    const { id } = await w.tour.createFriendly(K(0), { name: 'สาย', size });
    for (let i = 1; i < n; i++) await w.tour.register(K(i), id);
    for (let i = 0; i < n; i++) await w.tour.checkIn(K(i), id, w.deck, []);
    return id;
  };
  const row = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournaments WHERE id=$1`, [id])).rows[0];

  it('does not start with fewer than 4 players', async () => {
    const id = await room(8, 3);
    await expect(w.tour.hostStart(K(0), id)).rejects.toMatchObject({ code: 409 });
    await w.tour.hostCancel(K(0), id);
  });
  it('does not start while somebody in the room is not ready', async () => {
    const id = await room(8, 4);
    await w.tour.register(K(4), id);
    await expect(w.tour.hostStart(K(0), id)).rejects.toMatchObject({ code: 409 });
    await w.tour.hostCancel(K(0), id);
  });
  it('starts 5 of 8 with three BYEs, then winners follow the bracket down to one champion', async () => {
    const id = await room(8, 5);
    expect(await w.tour.hostStart(K(0), id)).toEqual({ players: 5, rounds: 3 });
    const r1 = await matches(id, 1);
    expect(r1.map(m => m.slot)).toEqual([0, 1, 2, 3]);
    expect(r1.filter(m => m.result_reason === 'bye').length).toBe(3);
    const real = r1.find(m => !m.result_reason)!;
    expect(real.best_of).toBe(1);
    await win(real);
    const winners = (await matches(id, 1)).map(m => m.winner_player_id);
    const r2 = await matches(id, 2);
    expect(r2.map(m => [m.p0, m.p1])).toEqual([[winners[0], winners[1]], [winners[2], winners[3]]]);
    expect(r2.map(m => m.best_of)).toEqual([3, 3]);
    await win(r2[0], r2[0].p1); await win(r2[1]);
    const r3 = await matches(id, 3);
    expect(r3.map(m => [m.p0, m.p1])).toEqual([[r2[0].p1, r2[1].p0]]);
    await win(r3[0]);
    expect(await row(id)).toMatchObject({ status: 'finished', champion_player_id: r3[0].p0, rounds: 3 });
  });
  it('gives a BYE when the neighbour in the bracket has nobody left', async () => {
    const id = await room(8, 7);
    await w.tour.hostStart(K(0), id);
    const r1 = await matches(id, 1);
    const bye = r1.find(m => m.result_reason === 'bye')!;
    await w.db.query(`UPDATE tournament_entries SET status='dq' WHERE tournament_id=$1 AND player_id=$2`, [id, bye.p0]);
    for (const m of r1.filter(m => !m.result_reason)) await win(m);
    const r2 = await matches(id, 2);
    const lone = r2.find(m => m.slot === Math.floor(bye.slot / 2))!;
    expect(lone).toMatchObject({ p1: null, status: 'done', result_reason: 'bye' });
    expect(lone.p0).toBe(lone.winner_player_id);
  });
});

describe('plan of a fixed bracket', () => {
  it('puts every BYE in the first round', () => {
    expect(planBracket(5).map(r => [r.players, r.matches, r.byes, r.bestOf])).toEqual([[5, 1, 3, 1], [4, 2, 0, 3], [2, 1, 0, 3]]);
    expect(planBracket(8).map(r => [r.matches, r.byes])).toEqual([[4, 0], [2, 0], [1, 0]]);
    expect(planBracket(13).map(r => r.matches)).toEqual([5, 4, 2, 1]);
  });
});

describe('host badge', () => {
  it('marks only the host, even when players share a name', async () => {
    const w = await tournamentWorld(2);
    await w.db.query(`UPDATE players SET name='ผู้เล่น'`);
    const { id } = await w.tour.createFriendly(w.players[0].key, { name: 'ชื่อซ้ำ', size: 4 });
    await w.tour.register(w.players[1].key, id);
    expect((await w.tour.get(w.players[1].key, id)).players.map(p => p.host)).toEqual([true, false]);
  }, 120_000);
});
