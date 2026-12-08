import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { damage, attackUnit, attackPlayer, canAttack, evolveHp, elementMultiplier } from '../src/engine/combat';
const u = (o: any = {}) => ({ hp: 100, atk: 50, def: 0, element: 'neutral' as const, ...o });

describe('combat v0', () => {
  it('damage = (ATK-DEF) x element, never negative', () => {
    expect(damage(u({ atk: 50 }), u({ def: 20 }))).toBe(30);
    expect(damage(u({ atk: 10 }), u({ def: 20 }))).toBe(0);
    expect(damage(u({ atk: 40, element: 'water' }), u({ element: 'fire' }))).toBe(60);   // strong x1.5
    expect(damage(u({ atk: 40, element: 'fire' }), u({ element: 'water' }))).toBe(30);   // weak x0.75
  });
  it('attack unit destroys at 0 and leaves LP alone', () => {
    expect(attackUnit(u({ atk: 150 }), u({ hp: 100 }))).toEqual({ dmg: 150, hp: 0, destroyed: true });
    expect(attackUnit(u({ atk: 30 }), u({ hp: 100 }))).toMatchObject({ hp: 70, destroyed: false });
  });
  it('direct attack only on an empty field; LP 0 wins', () => {
    expect(attackPlayer(u(), 1, 8000).ok).toBe(false);
    expect(attackPlayer(u({ atk: 300 }), 0, 8000)).toMatchObject({ ok: true, lp: 7700, won: false });
    expect(attackPlayer(u({ atk: 300 }), 0, 200)).toMatchObject({ lp: 0, won: true });
  });
  it('first player cannot attack on turn 1; evolution keeps damage', () => {
    expect(canAttack(1, true)).toBe(false); expect(canAttack(1, false)).toBe(true); expect(canAttack(3, true)).toBe(true);
    expect(evolveHp(90, 40, 150)).toBe(100);      // took 50 damage -> 150-50
    expect(evolveHp(90, 1, 100)).toBe(11); expect(evolveHp(10, 0, 5)).toBe(1);
  });
});

describe('element table = union of seed and export (owner decision 2026-11-25)', () => {
  it('matrix v3 (2026-12-08): every element beats exactly 2 and loses to exactly 2, no mutual pairs; multipliers follow it', () => {
    const E = JSON.parse(readFileSync('db/seed/elements.json', 'utf8')).elements as Record<string, { strong: string[] }>, ks = Object.keys(E);
    for (const a of ks) {
      expect(E[a].strong, a).toHaveLength(2); expect(ks.filter(b => E[b].strong.includes(a)), a).toHaveLength(2);
      for (const b of ks) { if (a === b) { expect(elementMultiplier(a, b)).toBe(1); continue; }
        const win = E[a].strong.includes(b), lose = E[b].strong.includes(a); expect(win && lose, a + b).toBe(false);
        expect(elementMultiplier(a, b), a + '>' + b).toBe(win ? 1.5 : lose ? 0.75 : 1); }
    }
    expect(elementMultiplier('water', 'fire')).toBe(1.5); expect(elementMultiplier('holy', 'dark')).toBe(1.5); expect(elementMultiplier('fire', 'nature')).toBe(1.5);
  });
});
