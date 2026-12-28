import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, ULT, ultEffect, ultText } from '../src/engine/game';

const ch = (i: number) => ({ id: 'C' + i, name: 'C' + i, type: 'character' as const, level: 15, hp: 40, atk: 30, def: 5, chain: 'c' + i });
const deck = Array.from({ length: 40 }, (_, i) => ch(i));
const fx = (o: any) => ({ trigger: 'on_attack', target: 'self', kind: 'atk', amount: 10, limit: 'turn', text: 't', ...o });
const game = (o: any = {}) => {
  const g = createGame([deck, deck], 3, 0, { interactive: false });
  g.players[0].partner = { id: 'C1', name: 'C1', effect: ultEffect({ ...ch(1), effects: [fx(o)] } as any), points: ULT.need };
  return g;
};
const unit = (g: any, p: number) => { let x = act({ ...g, active: p, phase: 'main' }, { t: 'summon', hand: 0, slot: 0 }); x.active = 0; x.players[p].summoned = false; return x; };
const press = (g: any) => act(g, { t: 'ult' });

describe('partner ultimate = the partner card\'s own ability (owner 2026-12-28)', () => {
  const two = (g: any, p: number) => { let x = unit(g, p); x = act({ ...x, active: p, phase: 'main' }, { t: 'summon', hand: 0, slot: 1 }); x.active = 0; x.players[p].summoned = false; return x; };
  it('an ATK buff covers the whole own board, then the points are spent', () => {
    let g = two(game(), 0);
    expect(legalActions(g).some(a => a.t === 'ult')).toBe(true);
    g = press(g);
    expect(g.players[0].field.slice(0, 2).map(u => u!.bonusAtk)).toEqual([15, 15]);
    expect(g.players[0].partner!.points).toBe(0);
    expect(g.players[0].partner!.used).toBe(true);
    g = act(act(g, { t: 'next' }), { t: 'next' });
    expect(g.players[0].field[0]!.bonusAtk).toBe(0);
  });
  it('a heal covers the whole own board; with nobody hurt it keeps its points', () => {
    const o = { kind: 'heal', amount: 10, target: 'ally1' };
    expect(() => press(two(game(o), 0))).toThrow();
    let g = two(game(o), 0); g.players[0].field[0]!.hp = 5; g.players[0].field[1]!.hp = 8;
    g = press(g);
    expect(g.players[0].field.slice(0, 2).map(u => u!.hp)).toEqual([35, 38]);
  });
  it('damage hits every enemy character', () => {
    const g = two(game({ kind: 'damage', amount: 10, target: 'enemy1' }), 1);
    expect(press(g).players[1].field.slice(0, 2).map(u => u!.hp)).toEqual([20, 20]);
  });
  it('without a board it is not offered', () => {
    for (const o of [{}, { kind: 'damage', amount: 10, target: 'enemy1' }]) {
      const g = game(o);
      expect(legalActions(g).some(a => a.t === 'ult')).toBe(false);
      expect(() => press(g)).toThrow();
    }
  });
  it('draw cards draw one more and never discard; a search for Evolution draws too', () => {
    for (const [o, n] of [[{ kind: 'draw', amount: 1 }, 3], [{ kind: 'draw', amount: 1, cost: 'discard1' }, 3], [{ kind: 'search_evo', amount: 1, target: 'deck' }, 3]] as const) {
      const g = game(o), grave = g.players[0].grave.length, out = press(g);
      expect(out.players[0].hand.length).toBe(g.players[0].hand.length + n);
      expect(out.players[0].grave.length).toBe(grave);
    }
  });
  it('the defensive abilities cover the board and last through the enemy turn', () => {
    let g = two(game({ kind: 'protect', amount: 0, trigger: 'on_summon' }), 0);
    g = press(g);
    expect(g.players[0].field.slice(0, 2).map(u => u!.untargetableTurn)).toEqual([g.turn + 1, g.turn + 1]);
    let h = two(game({ kind: 'atk', amount: -10, target: 'enemy1' }), 1);
    h = act(press(h), { t: 'next' }); h = act(h, { t: 'next' });
    expect(h.active).toBe(1);
    expect(h.players[1].field.slice(0, 2).map(u => u!.bonusAtk + (u!.auraAtk ?? 0))).toEqual([-15, -15]);
  });
  it('the same numbers for every card of a kind, stronger than a spell card, never permanent', () => {
    for (const [o, text] of [[{ kind: 'heal', amount: 10 }, 'ฝ่ายเราทั้งกระดานฟื้น HP 30'], [{ kind: 'damage', amount: 5, target: 'enemy1' }, 'ศัตรูทั้งกระดานเสีย HP 20'], [{ amount: 5, perm: true }, 'ฝ่ายเราทั้งกระดาน ATK +15 ถึงจบเทิร์น']] as const)
      expect(ultText(ultEffect({ ...ch(1), effects: [fx(o)] } as any))).toBe(text);
  });
  it('can be used once a game', () => {
    let g = press(two(game(), 0));
    g.players[0].partner!.points = ULT.need;
    expect(legalActions(g).some(a => a.t === 'ult')).toBe(false);
    expect(() => press(g)).toThrow();
  });
  it('a draw that would empty the deck is not offered', () => {
    const g = game({ kind: 'draw', amount: 1 });
    g.players[0].deck = g.players[0].deck.slice(0, 3);
    expect(() => press(g)).toThrow();
    expect(g.players[0].partner!.points).toBe(ULT.need);
  });
  it('charges +1 per own attack and +2 when an own unit is destroyed', () => {
    let g = unit(unit(game(), 0), 1);
    g.players[0].partner!.points = 0; g.turn = 3; g.phase = 'battle';
    g.players[0].field[0]!.summonedTurn = 1; g.players[0].field[0]!.hp = 1;
    g = act(g, { t: 'attack', from: 0, to: 0 });
    expect(g.players[0].field[0]).toBeNull();
    expect(g.players[0].partner!.points).toBe(3);
  });
  it('says what it does', () => {
    expect(ultText(ultEffect({ ...ch(1), effects: [fx({})] } as any))).toBe('ฝ่ายเราทั้งกระดาน ATK +15 ถึงจบเทิร์น');
    expect(ultText(ultEffect({ ...ch(1), effects: [] } as any))).toBe('จั่ว 3 ใบ');
  });
  it('a game without a partner never offers it', () => {
    const g = createGame([deck, deck], 3, 0);
    expect(legalActions(g).some(a => a.t === 'ult')).toBe(false);
    expect(() => act(g, { t: 'ult' })).toThrow();
  });
});
