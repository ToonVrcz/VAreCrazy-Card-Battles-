import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, ULT, ultStyleOf } from '../src/engine/game';

const ch = (i: number) => ({ id: 'C' + i, name: 'C' + i, type: 'character' as const, level: 15, hp: 40, atk: 30, def: 5, chain: 'c' + i });
const deck = Array.from({ length: 40 }, (_, i) => ch(i));
const game = (style: 'atk' | 'hold' | 'luck', seed = 3) => {
  const g = createGame([deck, deck], seed, 0);
  g.players[0].partner = { id: 'C1', name: 'C1', style, points: ULT.need };
  return g;
};
const unit = (g: any, p: number) => { let x = act({ ...g, active: p, phase: 'main' }, { t: 'summon', hand: 0, slot: 0 }); x.active = 0; x.players[p].summoned = false; return x; };

describe('partner ultimate', () => {
  it('atk: +10 ATK until the end of the turn, then points are spent', () => {
    let g = unit(game('atk'), 0);
    expect(legalActions(g).some(a => a.t === 'ult')).toBe(true);
    g = act(g, { t: 'ult' });
    expect(g.players[0].field[0]!.bonusAtk).toBe(10);
    expect(g.players[0].partner!.points).toBe(0);
    expect(() => act(g, { t: 'ult' })).toThrow();
    g = act(act(g, { t: 'next' }), { t: 'next' });
    expect(g.players[0].field[0]!.bonusAtk).toBe(0);
  });
  it('hold: heals own units (never above max) and gives LP (never above the start)', () => {
    let g = unit(game('hold'), 0);
    g.players[0].field[0]!.hp = 5; g.players[0].lp = 95;
    g = act(g, { t: 'ult' });
    expect(g.players[0].field[0]!.hp).toBe(25);
    expect(g.players[0].lp).toBe(100);
  });
  it('luck: exactly one of damage / draw / miss', () => {
    const seen = new Set<string>();
    for (let s = 1; s < 40; s++) {
      let g = unit(unit(game('luck', s), 0), 1);
      const hand = g.players[0].hand.length, hp = g.players[1].field[0]!.hp;
      g = act(g, { t: 'ult' });
      const dmg = hp - g.players[1].field[0]!.hp, drew = g.players[0].hand.length - hand;
      expect([[15, 0], [0, 2], [0, 0]]).toContainEqual([dmg, drew]);
      seen.add(`${dmg},${drew}`);
    }
    expect(seen.size).toBe(3);
  });
  it('charges +1 per own attack and +2 when an own unit is destroyed, capped', () => {
    let g = unit(unit(game('atk'), 0), 1);
    g.players[0].partner!.points = 0; g.turn = 3; g.phase = 'battle';
    g.players[0].field[0]!.summonedTurn = 1; g.players[0].field[0]!.hp = 1;
    g = act(g, { t: 'attack', from: 0, to: 0 });
    expect(g.players[0].field[0]).toBeNull();
    expect(g.players[0].partner!.points).toBe(3);
  });
  it('a game without a partner never offers it', () => {
    const g = createGame([deck, deck], 3, 0);
    expect(legalActions(g).some(a => a.t === 'ult')).toBe(false);
    expect(() => act(g, { t: 'ult' })).toThrow();
  });
});

describe('ultimate style belongs to the card (owner 2026-12-28)', () => {
  it('comes from ATK, which never changes: 30+ attacks, 22 or less holds, the rest is luck', () => {
    expect([50, 30].map(atk => ultStyleOf({ atk }))).toEqual(['atk', 'atk']);
    expect([22, 10].map(atk => ultStyleOf({ atk }))).toEqual(['hold', 'hold']);
    expect([23, 28].map(atk => ultStyleOf({ atk }))).toEqual(['luck', 'luck']);
  });
});
