import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, chainsOf, type CardDef } from '../src/engine/game';

const ch = (id: string, chain: string): CardDef => ({ id, name: id, type: 'character', level: 15, chain, hp: 60, atk: 20, def: 5, element: 'fire' } as any);
const sig = (link: string): CardDef => ({ id: 'SPL-T', name: 'SigT', type: 'spell', support: { kind: 'spell', link, ops: [{ op: 'heal', who: 'ally', amount: 10 }, { op: 'buff', who: 'link', stat: 'atk', until: 'turn', amount: 5 }] } } as any);

describe('Signature spell with an ally target only works on its linked character', () => {
  it('legal actions list only the linked character; casting on another character is refused', () => {
    const g = createGame([[ch('A', 'baby'), ch('B', 'other'), sig('baby'), ...Array(37).fill(ch('A', 'baby'))], Array(40).fill(ch('B', 'other'))] as any, 7, { first: 0 } as any);
    const me = g.players[0];
    const mk = (c: CardDef, slot: number) => { me.field[slot] = { uid: 100 + slot, card: c, hp: 30, maxHp: 60, atk: 20, def: 5, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 } as any; };
    mk(ch('A', 'baby'), 0); mk(ch('B', 'other'), 1);
    me.hand = [sig('baby')] as any; g.active = 0; g.phase = 'main'; me.sigUsed = false; me.evolved = false;
    const casts = legalActions(g).filter((a: any) => a.t === 'cast');
    expect(casts.map((a: any) => a.target.slot)).toEqual([0]);
    expect(() => act(g, { t: 'cast', hand: 0, target: { slot: 1 } } as any)).toThrow(/ผูกไว้/);
    expect(me.hand.length).toBe(1);                       // refused cast does not use the card
    const g2: any = act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any) ?? g, m2 = g2.players[0];
    expect(m2.hand.length).toBe(0); expect(m2.field[0].hp).toBe(40);
    expect(chainsOf(m2.field[1])).toEqual(['other']);
  });
});
