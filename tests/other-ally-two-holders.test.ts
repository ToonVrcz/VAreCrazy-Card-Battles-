import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, type CardDef } from '../src/engine/game';

// Owner 2026-12-24: with a fused Follow You already on the field, a newly summoned Follow You could not receive ส่งกำลังใจ (other_ally).
const ch = (id: string, chain: string): CardDef => ({ id, name: id, type: 'character', level: 15, chain, hp: 60, atk: 20, def: 5, element: 'fire' } as any);
const cheer = (): CardDef => ({ id: 'SPL-018', name: 'cheer', type: 'spell', support: { kind: 'spell', link: 'follow-you', ops: [{ op: 'buff', who: 'other_ally', stat: 'atk', until: 'turn', to: 30 }] } } as any);
const setup = (field: CardDef[], fusedAt?: number) => {
  const g = createGame([Array(40).fill(ch('FY', 'follow-you')), Array(40).fill(ch('B', 'other'))] as any, 7, { first: 0 } as any);
  const me = g.players[0];
  field.forEach((c, i) => { me.field[i] = { uid: 100 + i, card: c, hp: 30, maxHp: 60, atk: 20, def: 5, bonusAtk: 0, bonusDef: 0, mods: [], summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0, fused: i === fusedAt ? [c, ch('COPTER', 'copter')] : undefined } as any; });
  me.hand = [cheer()] as any; g.active = 0; g.phase = 'main'; me.sigUsed = false; me.evolved = false;
  return g;
};
const slots = (g: any) => legalActions(g).filter((a: any) => a.t === 'cast').map((a: any) => a.target.slot);
const cast = (g: any, slot: number) => (act(g, { t: 'cast', hand: 0, target: { slot } } as any) ?? g).players[0];

describe('other_ally Signature with two Follow You units on the field', () => {
  it.each([[0, 1], [1, 0]])('fused at %i: the other (new) Follow You can receive the buff', (fusedAt, fresh) => {
    const g = setup([ch('FY', 'follow-you'), ch('FY', 'follow-you')], fusedAt);
    expect(slots(g).sort()).toEqual([0, 1]);
    expect(cast(g, fresh).hand.length).toBe(0);
  });
  it('a lone Follow You still cannot target itself, and other characters can be targeted', () => {
    const g = setup([ch('FY', 'follow-you'), ch('B', 'other')]);
    expect(slots(g)).toEqual([1]);
    expect(() => cast(g, 0)).toThrow(/ตัวอื่น/);
  });
});
