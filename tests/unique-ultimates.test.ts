import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, ULT, ultEffect, ultText } from '../src/engine/game';
import { ULT_TABLE, ULT_PARTS } from '../src/engine/ultimates';
import * as E from '../src/play-entry';

const ch = (i: number) => ({ id: 'C' + i, name: 'C' + i, type: 'character' as const, level: 15, hp: 100, atk: 20 + (i % 3), def: 5, chain: 'c' + i });
const deck = Array.from({ length: 40 }, (_, i) => ch(i));
/** Both sides get two characters that are already able to act; player 0 holds a full meter with the given ultimate. */
function game(keys: string) {
  const g = createGame([deck, deck], 3, 0, { interactive: false });
  g.turn = 5;
  for (const p of g.players) for (const s of [0, 1]) p.field[s] = { uid: ++g.uid, card: ch(s + 1), hp: 100, maxHp: 100, atk: s ? 30 : 20, def: 5, bonusAtk: 0, bonusDef: 0, summonedTurn: 1, attacked: false, lockedUntil: 0, poison: 0 };
  g.players[0].partner = { id: 'P', name: 'P', effect: { trigger: 'on_summon', target: 'allies', kind: 'atk', amount: 0, limit: 'none', text: 't', ops: keys }, points: ULT.need };
  return g;
}
const press = (g: any) => act(g, { t: 'ult' });

describe('every partner has its own ultimate (owner 2027-01-02)', () => {
  const partners = E.defs.filter(d => d.type === 'character' && d.level === 15 && !d.id.startsWith('FUSR'));
  it('covers every Lv.15 character, no two alike', () => {
    expect(partners.length).toBeGreaterThan(0);
    expect(partners.filter(d => !ULT_TABLE[d.id]).map(d => d.id)).toEqual([]);
    const texts = partners.map(d => ultText(ultEffect(d)));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it('every entry can be pressed on a busy board', () => {
    for (const keys of Object.values(ULT_TABLE)) {
      const g = game(keys);
      g.players[0].field[0]!.hp = 50; g.players[0].lp = 50;
      g.players[0].grave.push(ch(7), ch(8)); g.players[1].back[0] = { card: ch(9), setTurn: 1 };
      expect(legalActions(g).some(a => a.t === 'ult'), keys).toBe(true);
      expect(press(g).players[0].partner!.used, keys).toBe(true);
    }
  });
  it('each part does what its text says', () => {
    expect(press(game('A')).players[1].field.slice(0, 2).map(u => u!.hp)).toEqual([80, 80]);
    expect(press(game('B')).players[1].field.slice(0, 2).map(u => u!.hp)).toEqual([100, 55]);
    expect(press(game('C')).players[1].lp).toBe(game('C').players[1].lp - 20);
    const d = game('D'); d.players[0].field[0]!.hp = 50;
    expect(press(d).players[0].field[0]!.hp).toBe(80);
    const e = game('E'); e.players[0].lp = 50;
    expect(press(e).players[0].lp).toBe(75);
    const h = game('J'); expect(press(h).players[0].hand.length).toBe(h.players[0].hand.length + 3);
    expect(press(game('AC')).players[1].field[0]!.hp).toBe(90);
    const l = game('L'); l.players[0].grave.push(ch(7), ch(8)); expect(press(l).players[0].grave.length).toBe(0);
    const n = game('N'); n.players[1].back[0] = { card: ch(9), setTurn: 1 }; n.players[1].back[1] = { card: ch(8), setTurn: 1 };
    expect(press(n).players[1].back.filter(Boolean).length).toBe(0);
    const m = press(game('M')); expect(m.players[1].field[1]).toBeNull();
    expect(press(game('K')).players[0].field[0]!.untargetableTurn).toBe(6);
  });
  it('stat changes last as long as the text says', () => {
    const buffs = (g: any, p: number) => (g.players[p].field[0].timed ?? []).map((t: any) => [t.stat, t.amount, t.until - g.turn]);
    expect(buffs(press(game('F')), 0)).toEqual([['atk', 15, 0]]);
    expect(buffs(press(game('G')), 0)).toEqual([['def', 10, 1]]);
    expect(buffs(press(game('H')), 1)).toEqual([['atk', -15, 1]]);
    expect(buffs(press(game('I')), 1)).toEqual([['def', -12, 0]]);
  });
  it('a locked enemy cannot attack on its next turn', () => {
    const g = act(act(press(game('O')), { t: 'next' }), { t: 'next' });
    expect(g.active).toBe(1);
    expect(legalActions(act(g, { t: 'next' })).filter(a => a.t === 'attack')).toEqual([]);
  });
  it('the extra attack lets the strongest own character attack twice', () => {
    let g = act(press(game('P')), { t: 'next' });
    g = act(g, { t: 'attack', from: 1, to: 0 });
    expect(legalActions(g).some(a => a.t === 'attack' && a.from === 1)).toBe(true);
    g = act(g, { t: 'attack', from: 1, to: 0 });
    expect(legalActions(g).some(a => a.t === 'attack' && a.from === 1)).toBe(false);
  });
  it('is not offered when no part would do anything', () => {
    const g = game('N');
    expect(legalActions(g).some(a => a.t === 'ult')).toBe(false);
    expect(() => press(g)).toThrow();
  });
  it('every part has a strong and a half-strength wording', () => {
    for (const p of Object.values(ULT_PARTS)) expect(p.strong).not.toBe(p.half);
  });
});
