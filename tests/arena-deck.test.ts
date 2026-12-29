import { describe, it, expect } from 'vitest';
import { arenaPick, ARENA_MAX } from '../src/engine/arena-deck';

const seeded = (s: number) => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const pool = ['common', 'uncommon', 'rare', 'epic', 'legendary'].flatMap(tier => Array.from({ length: tier === 'common' ? 20 : 8 }, (_, i) => ({ id: tier + i, tier })));
const count = (ids: string[], tier: string) => ids.filter(id => id.startsWith(tier)).length;

describe('arena cards: high tiers are rare (owner 2026-12-28)', () => {
  it('never exceeds the ceiling of a tier, whatever the luck', () => {
    for (let s = 1; s <= 400; s++) {
      const d = arenaPick(pool, 24, seeded(s), ARENA_MAX.support);
      expect(d).toHaveLength(24);
      expect(count(d, 'legendary')).toBeLessThanOrEqual(1);
      expect(count(d, 'epic')).toBeLessThanOrEqual(2);
      expect(count(d, 'rare')).toBeLessThanOrEqual(4);
      for (const id of new Set(d)) expect(d.filter(x => x === id).length).toBeLessThanOrEqual(id.startsWith('common') || id.startsWith('uncommon') ? 3 : 2);
      const c = arenaPick(pool, 16, seeded(s + 999), ARENA_MAX.characters);
      expect(new Set(c).size).toBe(16);
      expect(count(c, 'rare')).toBeLessThanOrEqual(2);
    }
  });
  it('is mostly common and uncommon', () => {
    const all = Array.from({ length: 300 }, (_, s) => arenaPick(pool, 24, seeded(s + 1), ARENA_MAX.support)).flat();
    expect((count(all, 'common') + count(all, 'uncommon')) / all.length).toBeGreaterThan(0.8);
  });
  it('a pool of one tier only still fills the set', () => {
    const only = pool.filter(c => c.tier === 'rare');
    expect(arenaPick(only, 12, seeded(1), ARENA_MAX.support)).toHaveLength(12);
  });
});
