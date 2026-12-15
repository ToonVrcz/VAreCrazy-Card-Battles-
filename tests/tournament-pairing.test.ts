import { describe, it, expect } from 'vitest';
import { TOURNAMENT_SIZES, roundCount, bestOfFor, pairRound } from '../src/engine/tournament-pairing';

// deterministic generator (mulberry32) so a failing case can be replayed
const seeded = (seed: number) => { let a = seed >>> 0; return (n: number) => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n); }; };
const ids = (n: number) => Array.from({ length: n }, (_, i) => 'p' + (i + 1));

describe('tournament pairing', () => {
  it('round sizes match the spec table for every allowed size', () => {
    const expected: Record<number, number> = { 4: 2, 6: 3, 8: 3, 10: 4, 12: 4, 16: 4, 18: 5, 24: 5, 32: 5 };
    for (const n of TOURNAMENT_SIZES) {
      let left = n, rounds = 0;
      while (left > 1) { left = Math.ceil(left / 2); rounds++; }
      expect(rounds).toBe(expected[n]);
      expect(roundCount(n)).toBe(expected[n]);
    }
  });

  it('each round pairs every player exactly once', () => {
    for (const n of [4, 5, 6, 7, 9, 10, 12, 18, 24, 32]) {
      const p = pairRound(ids(n), new Set(), seeded(n));
      const all = [...p.pairs.flat(), ...(p.bye ? [p.bye] : [])];
      expect(all.sort()).toEqual(ids(n).sort());
      expect(p.pairs.every(([a, b]) => a !== b)).toBe(true);
    }
  });

  it('even rounds have no bye, odd rounds have exactly one', () => {
    expect(pairRound(ids(8), new Set(), seeded(1)).bye).toBeNull();
    expect(pairRound(ids(7), new Set(), seeded(1)).bye).not.toBeNull();
    expect(pairRound(ids(7), new Set(), seeded(1)).pairs).toHaveLength(3);
  });

  it('bye never goes to someone who already had one while another candidate exists', () => {
    const had = new Set(ids(5).slice(1)); // everyone but p1 had a bye
    for (let s = 1; s <= 50; s++) expect(pairRound(ids(5), had, seeded(s)).bye).toBe('p1');
  });

  it('bye goes to a player who had one only when everyone had one', () => {
    const p = pairRound(ids(3), new Set(ids(3)), seeded(3));
    expect(ids(3)).toContain(p.bye);
  });

  it('bestOfFor: last two rounds are best of 3', () => {
    expect([bestOfFor(1, 3), bestOfFor(1, 2), bestOfFor(2, 3), bestOfFor(3, 3)]).toEqual([1, 3, 3, 3]);
    expect([bestOfFor(1, 4), bestOfFor(2, 4), bestOfFor(3, 4), bestOfFor(4, 4)]).toEqual([1, 1, 3, 3]);
  });

  it('is deterministic with a fixed rnd and does not mutate the input', () => {
    const input = ids(9), copy = [...input];
    const a = pairRound(input, new Set(), seeded(42)), b = pairRound(input, new Set(), seeded(42));
    expect(a).toEqual(b);
    expect(input).toEqual(copy);
  });

  it('actually shuffles: different seeds give different first pairs', () => {
    const first = new Set<string>();
    for (let s = 1; s <= 30; s++) first.add(pairRound(ids(8), new Set(), seeded(s)).pairs[0].join('-'));
    expect(first.size).toBeGreaterThan(5);
  });
});

import { planTournament, estimateTime } from '../src/engine/tournament-pairing';
describe('tournament plan and time estimate (shown before creating a room)', () => {
  it('plans every round with matches and byes', () => {
    expect(planTournament(6)).toEqual([
      { round: 1, players: 6, matches: 3, byes: 0, bestOf: 1 },
      { round: 2, players: 3, matches: 1, byes: 1, bestOf: 3 },
      { round: 3, players: 2, matches: 1, byes: 0, bestOf: 3 }]);
    expect(planTournament(10).map(r => [r.players, r.matches, r.byes])).toEqual([[10, 5, 0], [5, 2, 1], [3, 1, 1], [2, 1, 0]]);
    expect(planTournament(32).length).toBe(5);
  });
  it('estimates minutes: bo1 = prep + one game, bo3 between 2 and 3 games', () => {
    const e = estimateTime(4, 300, 60, 8);   // 2 rounds, both Bo3
    expect(e.rounds).toBe(2);
    expect(e.maxMatches).toBe(2);
    expect(e.firstOutMin).toBe(5 + 3 * 8 + 2);          // round 1 worst case: prep 5 + 3 games + 2 breaks of 1
    expect(e.totalMin[0]).toBe(2 * (5 + 2 * 8 + 1));      // best case
    expect(e.totalMin[1]).toBe(2 * (5 + 3 * 8 + 2));      // worst case
  });
  it('no break minutes when deck change between games is off', () => {
    expect(estimateTime(4, 300, 0, 8).firstOutMin).toBe(5 + 3 * 8);
  });
});
