// Attack / trap_fired events carry the card id so the UI shows the right art (class names like "Merchant" are shared by many cards).
import { describe, it, expect } from 'vitest';
import { createGame, act, type CardDef, type Game, type Unit } from '../src/engine/game';

const ch = (id: string, name: string): CardDef => ({ id, name, type: 'character', level: 15, chain: id.toLowerCase(), hp: 80, atk: 30, def: 2, element: 'neutral' });
const put = (g: Game, side: 0 | 1, slot: number, c: CardDef) => { const u = { uid: ++g.uid, card: c, hp: c.hp!, maxHp: c.hp!, atk: c.atk!, def: c.def, bonusAtk: 0, bonusDef: 0, attacked: false, summonedTurn: 0, lockedUntil: 0 } as unknown as Unit; g.players[side].field[slot] = u; };

describe('event card ids', () => {
  it('attack events include cid so two cards with the same class name stay distinguishable', () => {
    let g = createGame([Array.from({ length: 30 }, (_, i) => ch('A' + i, 'Merchant')), Array.from({ length: 30 }, (_, i) => ch('B' + i, 'Merchant'))], 1, 0, { storyLinks: [], fusionPairs: [], interactive: true });
    g.turn = 3; g.active = 0; g.phase = 'battle';
    put(g, 0, 0, ch('CHAEM-015', 'Merchant')); put(g, 0, 1, ch('MON-015', 'Merchant')); put(g, 1, 0, ch('PK-015', 'Merchant'));
    g = act(g, { t: 'attack', from: 1, to: 0 });
    const ev = g.events!.filter(e => e.t === 'attack').pop()!;
    expect(ev.card).toBe('Merchant');
    expect(ev.cid).toBe('MON-015');
  });
});
