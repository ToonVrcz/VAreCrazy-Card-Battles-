import { describe, it, expect } from 'vitest';
import { themedFusionBonus, THEMED_FUSION } from '../src/engine/game';
const c = (id: string, chain: string) => ({ id, name: id, type: id.startsWith('FUS') ? 'fusion' : 'character', level: 15, chain, hp: 80, atk: 20, def: 8, element: null } as any);
describe('themed fusion bonus', () => {
  it('gives +20/+6/+2 only for the card\'s own pair, either order', () => {
    expect(themedFusionBonus(c('FUS-002', ''), c('A', 'copter'), c('B', 'follow-you'))).toEqual({ hp: 20, atk: 6, def: 2 });
    expect(themedFusionBonus(c('FUS-002', ''), c('B', 'follow-you'), c('A', 'copter'))).toEqual({ hp: 20, atk: 6, def: 2 });
  });
  it('gives nothing for other pairs or the plain Fusion card', () => {
    expect(themedFusionBonus(c('FUS-002', ''), c('A', 'copter'), c('B', 'wolf-cub'))).toBeNull();
    expect(themedFusionBonus(c('FUS-001', ''), c('A', 'copter'), c('B', 'follow-you'))).toBeNull();
    expect(Object.keys(THEMED_FUSION)).toHaveLength(12);
  });
});

import { createGame, act, RULES } from '../src/engine/game';
describe('themed fusion in a game', () => {
  const ch = (id: string, chain: string) => ({ id, name: id, type: 'character', level: 15, chain, hp: 80, atk: 20, def: 8, element: null, effects: [] } as any);
  const mk = (fid: string) => {
    const filler = Array.from({ length: 30 }, (_, i) => ch('X' + i, 'x' + i));
    const fus = { id: fid, name: fid, type: 'fusion', level: null, chain: null, hp: null, atk: null, def: 0, element: null } as any;
    const g = createGame([[ch('A', 'copter'), ch('B', 'follow-you'), fus, ...filler], [...filler]], 1, 0, { fusionPairs: [{ a: 'copter', b: 'follow-you', hp: 25, atk: 10, def: 4 } as any], bottomPct: 30, cfg: undefined });
    const me = g.players[0]; me.hand = [ch('A', 'copter'), ch('B', 'follow-you'), fus];
    const g2 = act(g, { t: 'fuse', fusion: 2, top: 0, bottom: 1, slot: 0 } as any);
    return g2.players[0].field[0]!;
  };
  it('themed card: bottom 50% instead of 30% plus +20/+6/+2 over the plain one', () => {
    const t = mk('FUS-002'), p = mk('FUS-001');
    expect(t.maxHp - p.maxHp).toBe(20 + 16); expect(t.atk - p.atk).toBe(6 + 4); expect(t.def - p.def).toBe(2 + 2);
  });
  it('themed card is locked to its own pair; plain Fusion still takes any ticked pair', () => {
    const filler = Array.from({ length: 30 }, (_, i) => ch('X' + i, 'x' + i));
    const fus = { id: 'FUS-002', name: 'FUS-002', type: 'fusion', level: null, chain: null, hp: null, atk: null, def: 0, element: null } as any;
    const g = createGame([[ch('A', 'copter'), ch('W', 'wolf-cub'), fus, ...filler], [...filler]], 1, 0, { fusionPairs: [{ a: 'copter', b: 'wolf-cub', hp: 25, atk: 10, def: 4 } as any] });
    g.players[0].hand = [ch('A', 'copter'), ch('W', 'wolf-cub'), fus];
    expect(() => act(g, { t: 'fuse', fusion: 2, top: 0, bottom: 1, slot: 0 } as any)).toThrow(/คู่ตัวละครธีม/);
  });
  it('themed fuse turns the unit into its result card (own id/name, same stats, originals return to grave on death); plain Fusion does not', () => {
    const t = mk('FUS-002'), p = mk('FUS-001');
    expect(t.card.id).toBe('FUSR-002'); expect(t.card.name).toBe('Follow You Sovereign'); expect(t.card.hp).toBe(t.maxHp); expect(t.card.atk).toBe(t.atk);
    expect(t.fused?.map(x => x.id)).toEqual(['B', 'A']);   // the named character (Follow You) is always the top card
    expect(p.card.id).toBe('A');
  });
});

describe('themed fusion has fixed stats whatever the pick order', () => {
  const ch = (id: string, chain: string, hp: number, atk: number) => ({ id, name: id, type: 'character', level: 15, chain, hp, atk, def: 8, element: 'fire', effects: [] } as any);
  const run = (swap: boolean) => {
    const filler = Array.from({ length: 30 }, (_, i) => ch('X' + i, 'x' + i, 80, 20));
    const fus = { id: 'FUS-002', name: 'FUS-002', type: 'fusion', level: null, chain: null, hp: null, atk: null, def: 0, element: null } as any;
    const cop = ch('COP', 'copter', 60, 30), fy = ch('FY', 'follow-you', 100, 10);
    const g = createGame([[cop, fy, fus, ...filler], [...filler]], 1, 0, { fusionPairs: [{ a: 'copter', b: 'follow-you', hp: 25, atk: 10, def: 4 } as any] });
    g.players[0].hand = swap ? [fy, cop, fus] : [cop, fy, fus];
    const u = act(g, { t: 'fuse', fusion: 2, top: 0, bottom: 1, slot: 0 } as any).players[0].field[0]!;
    return { hp: u.maxHp, atk: u.atk, def: u.def, name: u.card.name, el: u.card.element };
  };
  it('same HP/ATK/DEF and card for both orders', () => { expect(run(true)).toEqual(run(false)); });
});

