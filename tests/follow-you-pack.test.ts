import { describe, it, expect } from 'vitest';
import { createGame, act, type CardDef } from '../src/engine/game.ts';
import { validateSupport } from '../src/engine/support-registry.ts';
import { readFileSync } from 'node:fs';

const gen = JSON.parse(readFileSync('db/seed/draw-cards.json', 'utf8')), sig = JSON.parse(readFileSync('db/seed/signature-cards.json', 'utf8'));
const pack = [...gen, ...sig].filter((c: any) => /^(SPL-0(7[5-9]|8[0-7])|TRP-0(6[4-9]|7[0-4]))$/.test(c.character_id));

describe('Follow You pack data', () => {
  it('has 24 spell/trap cards and each passes the support validator', () => {
    expect(pack).toHaveLength(24);
    for (const c of pack) { const r = validateSupport(c.support, { cardType: c.card_type }); expect(r.errors, c.character_id).toEqual([]); }
  });
  it('new ops are accepted: revive (global) and bounce (enemy spell / attacker trap)', () => {
    expect(validateSupport({ kind: 'spell', link: '', ops: [{ op: 'revive', amount: 1 }] }).errors).toEqual([]);
    expect(validateSupport({ kind: 'spell', link: '', ops: [{ op: 'bounce', who: 'enemy' }] }).errors).toEqual([]);
    expect(validateSupport({ kind: 'trap', link: '', trigger: 'enemy_attack', ops: [{ op: 'bounce', who: 'attacker' }] }).errors).toEqual([]);
    expect(validateSupport({ kind: 'trap', link: '', trigger: 'enemy_attack', ops: [{ op: 'bounce', who: 'enemy' }] }).errors.length).toBeGreaterThan(0);
  });
});

const def = (id: string, chain: string, hp = 100, atk = 20, d = 0): CardDef => ({ id, name: id, type: 'character', level: 15, chain, hp, atk, def: d, element: null });
const spl = (cid: string): CardDef => { const s = pack.find((c: any) => c.character_id === cid); return { id: cid, name: s.name, type: s.card_type, level: null, chain: null, hp: null, atk: null, def: 0, element: null, support: s.support } as CardDef; };
const filler = (n: number) => Array.from({ length: n }, (_, i) => def('F' + i, 'fill' + i));
const put = (g: any, pi: 0 | 1, slot: number, c: CardDef) => { const u = { uid: 900 + slot + pi * 10, card: c, hp: c.hp!, maxHp: c.hp!, atk: c.atk!, def: c.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 } as any; g.players[pi].field[slot] = u; return u; };
function setup() {
  const g = createGame([[def('A0', 'a0'), ...filler(40)], [def('E0', 'e0'), ...filler(40)]], 1, 0);
  for (const p of g.players) { p.hand = []; p.field = Array(7).fill(null); p.back = Array(5).fill(null); p.grave = []; }
  return g;
}
describe('revive / bounce engine ops', () => {
  it('revive spell returns the latest Lv.15 character from the graveyard to the hand (never a form)', () => {
    const g = setup(); const me = g.players[0];
    me.grave = [def('G1', 'g1'), { ...def('G2', 'g2'), level: 40 } as CardDef, def('G3', 'g3')]; me.hand = [spl('SPL-080')];
    const r: any = apply0(g, { t: 'cast', hand: 0 });
    expect(r.players[0].hand.map((c: CardDef) => c.id)).toEqual(['G3']);
    expect(r.players[0].grave.map((c: CardDef) => c.id)).toEqual(['G1', 'G2', 'SPL-080']);
  });
  it('bounce spell sends the chosen enemy back to its owner hand', () => {
    const g = setup(); g.players[0].hand = [spl('SPL-081')]; put(g, 1, 2, def('E9', 'e9'));
    const r: any = apply0(g, { t: 'cast', hand: 0, target: { slot: 2 } });
    expect(r.players[1].field[2]).toBeNull(); expect(r.players[1].hand.map((c: CardDef) => c.id)).toContain('E9');
  });
  it('bounce trap returns the attacker to its hand and the attack is over', () => {
    const g = setup(); g.turn = 2; g.active = 1; g.phase = 'battle';
    put(g, 0, 0, def('D0', 'd0')); const atk = put(g, 1, 0, def('ATK', 'atk')); atk.summonedTurn = 0;
    g.players[0].back[0] = { card: spl('TRP-069'), setTurn: 0 } as any;
    const r: any = apply0(g, { t: 'attack', from: 0, to: 0 });
    expect(r.players[1].field[0]).toBeNull(); expect(r.players[1].hand.map((c: CardDef) => c.id)).toContain('ATK');
    expect(r.players[0].field[0].hp).toBe(100);
  });
});
function apply0(g: any, a: any) { return act(g, a) as any; }
