import { describe, it, expect } from 'vitest';
import { createGame, act, type CardDef } from '../src/engine/game.ts';
import { readFileSync } from 'node:fs';
// Owner 2026-12-22: revive effects let the owner choose WHICH Lv.15 character returns (interactive games); non-interactive keeps the newest.
const gen = JSON.parse(readFileSync('db/seed/draw-cards.json', 'utf8')), sig = JSON.parse(readFileSync('db/seed/signature-cards.json', 'utf8'));
const all = [...gen, ...sig];
const def = (id: string, chain: string): CardDef => ({ id, name: id, type: 'character', level: 15, chain, hp: 100, atk: 20, def: 0, element: null });
const spl = (cid: string): CardDef => { const s = all.find((c: any) => c.character_id === cid); return { id: cid, name: s.name, type: s.card_type, level: null, chain: null, hp: null, atk: null, def: 0, element: null, support: s.support } as any; };
const filler = (n: number) => Array.from({ length: n }, (_, i) => def('F' + i, 'fill' + i));
function setup(interactive: boolean) {
  const g = createGame([[def('A0', 'a0'), ...filler(40)], [def('E0', 'e0'), ...filler(40)]], 1, 0, { interactive } as any);
  for (const p of g.players) { p.hand = []; p.field = Array(7).fill(null); p.back = Array(5).fill(null); p.grave = []; }
  g.players[0].grave = [def('G1', 'g1'), { ...def('G2', 'g2'), level: 40 } as CardDef, def('G3', 'g3')];
  return g;
}
describe('revive pick', () => {
  it('interactive: the spell asks which card; the chosen one goes to hand', () => {
    const g = setup(true); g.players[0].hand = [spl('SPL-080')];
    const p: any = act(g, { t: 'cast', hand: 0 } as any);
    expect(p.pending?.event).toBe('effect_target'); expect(p.pending.info.kind).toBe('revive');
    expect(p.pending.info.choices.map((c: any) => c.id)).toEqual(['G1', 'G3']);   // the Lv.40 form is not offered
    const r: any = act(p, { t: 'respond', back: p.pending.info.choices[0].slot } as any);
    expect(r.pending).toBeUndefined(); expect(r.players[0].hand.map((c: CardDef) => c.id)).toEqual(['G1']);
    expect(r.players[0].grave.map((c: CardDef) => c.id)).toEqual(['G2', 'G3', 'SPL-080']);
  });
  it('interactive: a single candidate needs no question', () => {
    const g = setup(true); g.players[0].grave = [def('G1', 'g1')]; g.players[0].hand = [spl('SPL-080')];
    const r: any = act(g, { t: 'cast', hand: 0 } as any);
    expect(r.pending).toBeUndefined(); expect(r.players[0].hand.map((c: CardDef) => c.id)).toEqual(['G1']);
  });
  it('non-interactive (sims, tests) still takes the newest Lv.15', () => {
    const g = setup(false); g.players[0].hand = [spl('SPL-080')];
    const r: any = act(g, { t: 'cast', hand: 0 } as any);
    expect(r.pending).toBeUndefined(); expect(r.players[0].hand.map((c: CardDef) => c.id)).toEqual(['G3']);
  });
  it('trap TRP-070 asks its owner when an ally goes to the graveyard', () => {
    const g = setup(true); g.turn = 2; g.active = 1; g.phase = 'battle';
    const mk = (pi: 0 | 1, slot: number, c: CardDef, hp = 100) => { const u: any = { uid: 900 + slot + pi * 10, card: c, hp, maxHp: 100, atk: c.atk!, def: c.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 0 }; g.players[pi].field[slot] = u; return u; };
    mk(0, 0, def('D0', 'd0'), 1); const atk = mk(1, 0, def('ATK', 'atk')); atk.atk = 50; atk.summonedTurn = 0;
    g.players[0].back[0] = { card: spl('TRP-070'), setTurn: 0 } as any;
    let r: any = act(g, { t: 'attack', from: 0, to: 0 } as any);
    for (let i = 0; i < 3 && r.pending; i++) {
      const pd = r.pending; if (pd.event === 'effect_target') break;
      r = act(r, { t: 'respond', back: pd.options[0] } as any);
    }
    expect(r.pending?.event).toBe('effect_target'); expect(r.pending.info.kind).toBe('revive'); expect(r.pending.responder).toBe(0);
    r = act(r, { t: 'respond', back: r.pending.info.choices[0].slot } as any);
    expect(r.pending).toBeUndefined(); expect(r.players[0].hand.map((c: CardDef) => c.id)).toContain('G1');
  });
});
