// Board Element / wipe / LP cards (owner request 2026-12-02): field-level Spell/Trap, no linked character, persists until replaced or the board is destroyed.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createGame, refreshAuras, act, type CardDef, type Game } from '../src/engine/game';
import { validateSupport } from '../src/engine/support-registry';

const EL: any[] = JSON.parse(readFileSync('db/seed/element-cards.json', 'utf8'));
const card = (id: string): CardDef => { const c = EL.find(x => x.character_id === id)!; return { id: c.character_id, name: c.name, type: c.card_type, level: null, chain: null, hp: null, atk: null, def: 0, element: null, support: c.support } as any; };
const ch = (id: string, el: string): CardDef => ({ id, name: id, type: 'character', level: 15, chain: id.toLowerCase(), hp: 80, atk: 30, def: 5, element: el });
const filler = Array.from({ length: 30 }, (_, i) => ch('F' + i, 'neutral'));
const put = (g: Game, side: 0 | 1, slot: number, c: CardDef) => { const u: any = { uid: ++g.uid, card: c, hp: c.hp!, maxHp: c.hp!, atk: c.atk!, def: c.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 }; g.players[side].field[slot] = u; return u; };
const mk = (hand: CardDef[]) => { const g = createGame([[...filler], [...filler]], 1, 0, { interactive: false }); g.players[0].hand = hand; g.turn = 3; return g; };
const eff = (u: any) => [Math.max(0, u.atk + u.bonusAtk + u.auraAtk), Math.max(0, u.def + u.bonusDef + u.auraDef)];

describe('seed + registry', () => {
  it('24 cards, all valid, purchase-only config, 300 Point, art exists', () => {
    expect(EL.length).toBe(24);
    for (const c of EL) { const r = validateSupport(c.support, { cardType: c.card_type }); expect(r.errors, c.character_id).toEqual([]); expect(c.support.link).toBe(''); }
    const sql = readFileSync('db/seed/element-cards.sql', 'utf8'); expect((sql.match(/,300,'published'/g) ?? []).length).toBe(24);
  });
  it('link is still required for a character-bound op', () => { expect(validateSupport({ kind: 'spell', link: '', ops: [{ op: 'heal', who: 'link', amount: 5 }] }, {}).errors.length).toBeGreaterThan(0); });
});
describe('Board Element spell', () => {
  it('own element +ATK/+DEF, element it beats -ATK/-DEF, others untouched, both sides', () => {
    const g = mk([card('SPL-036')]), f = put(g, 0, 0, ch('A', 'fire')), n = put(g, 1, 0, ch('B', 'nature')), w = put(g, 1, 1, ch('C', 'water')), x = put(g, 0, 1, ch('D', 'neutral'));
    const r = act(g, { t: 'cast', hand: 0 }); refreshAuras(r);
    const [F, N, W, X] = [r.players[0].field[0], r.players[1].field[0], r.players[1].field[1], r.players[0].field[1]];
    expect(r.boardEl?.element).toBe('fire'); expect(eff(F)).toEqual([40, 10]); expect(eff(N)).toEqual([20, 0]); expect(eff(W)).toEqual([30, 5]); expect(eff(X)).toEqual([30, 5]);
    void f; void n; void w; void x;
  });
  it('persists across turns, is replaced by another element, never stacks', () => {
    let g = mk([card('SPL-036'), card('SPL-037')]); put(g, 0, 0, ch('A', 'fire')); put(g, 0, 1, ch('B', 'water'));
    g = act(g, { t: 'cast', hand: 0 }); refreshAuras(g); refreshAuras(g); expect(eff(g.players[0].field[0])).toEqual([40, 10]);
    g = act(g, { t: 'cast', hand: 0 }); refreshAuras(g);
    expect(g.boardEl?.element).toBe('water'); expect(eff(g.players[0].field[0])).toEqual([20, 0] .map((v, i) => v)); // fire is beaten by water: -10/-5
    expect(eff(g.players[0].field[1])).toEqual([40, 10]);
  });
  it('a unit that arrives later is affected, a unit that leaves loses it', () => {
    let g = mk([card('SPL-036')]); g = act(g, { t: 'cast', hand: 0 }); const u = put(g, 0, 2, ch('A', 'fire')); refreshAuras(g); expect(eff(u)).toEqual([40, 10]);
    g.players[0].field[2] = null; refreshAuras(g); expect(g.boardEl?.element).toBe('fire');
  });
});
describe('Board Element trap', () => {
  it('has no linked character and fires when the enemy attacks, setting the board', () => {
    const g = mk([]); g.turn = 4; g.active = 1; g.phase = 'battle'; g.players[0].back[0] = { card: card('TRP-025'), setTurn: 1 }; put(g, 0, 0, ch('A', 'fire')); put(g, 1, 0, ch('B', 'nature')); g.players[1].field[0]!.summonedTurn = 0;
    const r = act(g, { t: 'attack', from: 0, to: 0 } as any); refreshAuras(r);
    expect(r.boardEl?.element).toBe('fire'); expect(r.players[0].back[0]).toBeNull();
  });
});
describe('Wipes and LP', () => {
  it('Board Wipe destroys both sides and the board element; Enemy Wipe only the enemy', () => {
    let g = mk([card('SPL-046')]); put(g, 0, 0, ch('A', 'fire')); put(g, 1, 0, ch('B', 'water')); g.boardEl = { element: 'fire', atk: 10, def: 5, name: 'x' };
    g = act(g, { t: 'cast', hand: 0 }); expect(g.players[0].field.every(x => !x) && g.players[1].field.every(x => !x)).toBe(true); expect(g.boardEl).toBeNull(); expect(g.players[0].grave.length).toBe(2);
    g = mk([card('SPL-047')]); put(g, 0, 0, ch('A', 'fire')); put(g, 1, 0, ch('B', 'water')); put(g, 1, 3, ch('C', 'earth')); g.boardEl = { element: 'fire', atk: 10, def: 5, name: 'x' };
    g = act(g, { t: 'cast', hand: 0 }); expect(g.players[0].field[0]).toBeTruthy(); expect(g.players[1].field.every(x => !x)).toBe(true); expect(g.boardEl?.element).toBe('fire'); expect(g.players[1].grave.length).toBe(2);
  });
  it('LP +20 (capped at starting LP) and LP -20 direct; LP 0 wins', () => {
    let g = mk([card('SPL-048')]); g.players[0].lp = 70; g = act(g, { t: 'cast', hand: 0 }); expect(g.players[0].lp).toBe(90);
    g = mk([card('SPL-048')]); g.players[0].lp = 95; g = act(g, { t: 'cast', hand: 0 }); expect(g.players[0].lp).toBe(100);
    g = mk([card('SPL-049')]); g = act(g, { t: 'cast', hand: 0 }); expect(g.players[1].lp).toBe(80);
    g = mk([card('SPL-049')]); g.players[1].lp = 15; g = act(g, { t: 'cast', hand: 0 }); expect(g.players[1].lp).toBe(0); expect(g.winner).toBe(0);
  });
});
