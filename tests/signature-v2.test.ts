import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame, act, legalActions, type CardDef, type Game } from '../src/engine/game.ts';
import { validateSupport } from '../src/engine/support-registry.ts';

// Signature v2 (owner 2026-12-08): migration 056 raises the WEAK stat of the linked character up to a baseline ("to") instead of stacking a flat number.
const SQL = readFileSync('db/migrations/056_signature_v2.up.sql', 'utf8');
const rows = [...SQL.matchAll(/UPDATE cards SET support='(.*?)'::jsonb, rules_text='(.*?)' WHERE character_id='([A-Z]+-\d+)';/g)].map(m => ({ id: m[3], support: JSON.parse(m[1].replace(/''/g, "'")), text: m[2].replace(/''/g, "'") }));
const get = (id: string) => rows.find(r => r.id === id)!;
const def = (id: string, chain: string, hp = 100, atk = 20, d = 0): CardDef => ({ id, name: id, type: 'character', level: 15, chain, hp, atk, def: d, element: null });
const card = (r: any): CardDef => ({ id: r.id, name: r.id, type: r.support.kind, level: null, chain: null, hp: null, atk: null, def: 0, element: null, support: r.support });
const filler = () => Array.from({ length: 40 }, (_, i) => def('F' + i, 'fill' + i));
const put = (g: Game, pi: 0 | 1, slot: number, c: CardDef) => { const u = { uid: 900 + slot + pi * 10, card: c, hp: c.hp!, maxHp: c.hp!, atk: c.atk!, def: c.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 } as any; g.players[pi].field[slot] = u; return u; };
const setup = (chain: string, hp: number, atk: number, d: number) => { const g = createGame([[def(chain.toUpperCase() + '-015', chain), ...filler()], [def('E0', 'e0'), ...filler()]], 1, 0); g.players[0].hand = []; g.players[1].hand = []; g.players[0].field = Array(7).fill(null); g.players[1].field = Array(7).fill(null); const u = put(g, 0, 0, def(chain.toUpperCase() + '-015', chain, hp, atk, d)); return { g, u }; };
const eff = (u: any, k: 'atk' | 'def') => Math.max(0, u[k] + (k === 'atk' ? u.bonusAtk : u.bonusDef) + (k === 'atk' ? u.auraAtk ?? 0 : u.auraDef ?? 0));

describe('Signature v2 data (migration 056)', () => {
  it('rewrites 38 cards and every config + text is valid', () => {
    expect(rows.length).toBe(38);
    for (const r of rows) { expect(validateSupport(r.support, { cardType: r.support.kind }).errors, r.id).toEqual([]); expect(r.text.length, r.id).toBeGreaterThan(10); }
  });
  it('numbers stay modest: raise-to targets ATK<=34, DEF<=20, heal-to<=80, flat buffs<=5, far below an Evolution (Lv40 avg ATK 52)', () => {
    for (const r of rows) for (const o of r.support.ops) {
      if (o.to != null) { if (o.op === 'buff') expect(o.to, r.id).toBeLessThanOrEqual(o.stat === 'atk' ? 34 : 20); else expect(o.to, r.id).toBeLessThanOrEqual(80); }
      else if (o.op === 'buff' && o.amount > 0) expect(o.amount, r.id).toBeLessThanOrEqual(5);
    }
  });
  it('the down migration restores every card', () => { expect((readFileSync('db/migrations/056_signature_v2.down.sql', 'utf8').match(/UPDATE cards/g) ?? []).length).toBe(38); });
});

describe('Signature v2 engine', () => {
  it('"raise to" lifts a weak DEF up to the baseline and never lowers a strong stat', () => {
    const r = get('SPL-017'), weak = setup('dnman', 80, 40, 3); weak.g.players[0].hand = [card(r)];
    const w = (act(weak.g, { t: 'cast', hand: 0 }) as Game).players[0].field[0]!; expect(eff(w, 'def')).toBe(14);
    const strong = setup('dnman', 80, 40, 20); strong.g.players[0].hand = [card(r)];
    const s = (act(strong.g, { t: 'cast', hand: 0 }) as Game).players[0].field[0]!; expect(eff(s, 'def')).toBe(20);
  });
  it('heal-to restores up to the target HP and caps at max HP', () => {
    const r = get('SPL-050'), a = setup('asuna', 100, 50, 1); a.u.hp = 40; a.g.players[0].hand = [card(r)];
    expect((act(a.g, { t: 'cast', hand: 0 }) as Game).players[0].field[0]!.hp).toBe(80);
    const b = setup('asuna', 60, 50, 1); b.u.hp = 40; b.g.players[0].hand = [card(r)];
    expect((act(b.g, { t: 'cast', hand: 0 }) as Game).players[0].field[0]!.hp).toBe(60);
  });
  it('only one Signature spell per turn', () => {
    const { g } = setup('dnman', 80, 40, 3); g.players[0].hand = [card(get('SPL-017')), card(get('SPL-017'))];
    const r = act(g, { t: 'cast', hand: 0 }) as Game;
    expect(() => act(r, { t: 'cast', hand: 0 })).toThrow(/1 ใบต่อเทิร์น/);
    expect(legalActions(r).some(a => a.t === 'cast')).toBe(false);
  });
  it('a Signature spell and an Evolution/Fusion special summon cannot share a turn', () => {
    const a = setup('dnman', 80, 40, 3); a.g.players[0].hand = [card(get('SPL-017'))]; a.g.players[0].evolved = true;
    expect(() => act(a.g, { t: 'cast', hand: 0 })).toThrow(/Signature/);
    const evoC = { id: 'EVO-1', name: 'EVO-1', type: 'evolution', level: null, chain: null, hp: null, atk: null, def: 0, element: null } as CardDef, fusC = { ...evoC, id: 'FUS-1', name: 'FUS-1', type: 'fusion' } as CardDef;
    const b = setup('dnman', 80, 40, 3); b.g.players[0].hand = [card(get('SPL-017')), evoC, fusC, def('X', 'x')];
    const r = act(b.g, { t: 'cast', hand: 0 }) as Game;
    expect(() => act(r, { t: 'evolve', slot: 0, evo: 0, form: 0, sacrifice: [] } as any)).toThrow(/Signature/);
    expect(() => act(r, { t: 'fuse', fusion: 1, top: 0, bottom: 2, slot: 1 } as any)).toThrow(/Signature/);
  });
  it('the Signature flag resets next turn', () => {
    const { g } = setup('dnman', 80, 40, 3); g.players[0].hand = [card(get('SPL-017'))];
    const r = act(g, { t: 'cast', hand: 0 }) as Game; expect(r.players[0].sigUsed).toBe(true);
    let n = r; for (let i = 0; i < 4; i++) n = act(n, { t: 'next' }) as Game; expect(n.active).toBe(0); expect(n.players[0].sigUsed).toBe(false);
  });
});
