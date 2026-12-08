// Owner rule (2026-12-09): evolution forms (Lv40/70/99) always go back to the Evolution deck, never to the graveyard or the hand.
import { describe, it, expect } from 'vitest';
import { createGame, act, type CardDef } from '../src/engine/game';

const ch = (id: string, level: number, chain = 'x'): CardDef => ({ id, name: id, type: 'character', level, chain, hp: 50, atk: 10, def: 0, element: 'neutral' });
const evo: CardDef = { id: 'EVO-001', name: 'EVO', type: 'evolution', level: null, chain: null, hp: null, atk: null, def: 0, element: null };
const filler = Array.from({ length: 30 }, (_, i) => ch('F' + i, 15, 'f' + i));
function setup(field: CardDef[], extra: CardDef[]) {
  const g = createGame([[...field, evo, ...filler], [...filler]], 1, 0, { extras: [extra, []] });
  g.players[0].hand = [evo]; g.players[0].field = Array(7).fill(null);
  field.forEach((c, i) => { g.players[0].field[i] = { card: c, hp: c.hp!, maxHp: c.hp!, atkBonus: 0 } as any; });
  return g;
}
const mkUnit = (g: any, i: number, c: CardDef) => { const base = g.players[0].field[0]; g.players[0].field[i] = { ...structuredClone(base), card: c, hp: c.hp, maxHp: c.hp }; };

describe('evolution forms return to the Evolution deck', () => {
  it('Lv40 -> Lv70: the evolving Lv40 and both sacrificed Lv40 go back to the Evolution deck, not the graveyard', () => {
    const g = setup([ch('A40', 40)], [ch('A70', 70)]); mkUnit(g, 1, ch('B40', 40, 'y')); mkUnit(g, 2, ch('C40', 40, 'z'));
    const r = act(structuredClone(g), { t: 'evolve', slot: 0, evo: 0, form: 0, sacrifice: [1, 2] } as any).players[0];
    expect(r.extra!.map(c => c.id).sort()).toEqual(['A40', 'B40', 'C40']);
    expect(r.grave.some(c => c.level === 40)).toBe(false);
    expect(r.grave.some(c => c.id === 'EVO-001')).toBe(true);   // the used Evolution card still goes to the graveyard
  });
  it('Lv15 sacrifices still go to the graveyard', () => {
    const g = setup([ch('A15', 15)], [ch('A40', 40)]); mkUnit(g, 1, ch('S15', 15, 'z'));
    const r = act(structuredClone(g), { t: 'evolve', slot: 0, evo: 0, form: 0, sacrifice: [1] } as any).players[0];
    expect(r.grave.map(c => c.id)).toContain('S15'); expect(r.grave.map(c => c.id)).toContain('A15'); expect(r.extra).toEqual([]);
  });
});
