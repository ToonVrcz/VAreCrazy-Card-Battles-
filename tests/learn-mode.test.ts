/** Learn-as-you-play (owner 2026-12-28): a new player's bot games open one system at a time. */
import { describe, expect, it } from 'vitest';
import { partnerChoices, LAST_STAGE, PARTNERS, learnCfg, learnDeck, learnFoeLp, learnNew, placePartner } from '../src/engine/learn';
import { createGame, act } from '../src/engine/game';
import { botPick } from '../src/engine/bot';
import { DEFAULT_CONFIG } from '../src/engine/config';
import { defs, pairs } from '../src/play-entry';

const D = defs as any[];
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const deck = (stage: number, partner = PARTNERS[0], seed = 7) => learnDeck(D, partner, stage, seeded(seed), pairs);
const count = (d: any[], t: string) => d.filter(c => c.type === t).length;

describe('learn mode', () => {
  it('offers three partners that exist and can evolve later', () => {
    expect(PARTNERS).toEqual(['FOLLOW-YOU-015', 'LALAPING-015', 'SATOSHI-015']); // owner 2026-12-28: the story characters
    expect(PARTNERS).toHaveLength(3);
    for (const id of PARTNERS) {
      const c = D.find(d => d.id === id);
      expect(c.level).toBe(15);
      expect(D.some(d => d.level === 40 && d.chain === c.chain)).toBe(true);
    }
  });

  it('adds one system per game: characters, spells, traps, elements, evolution', () => {
    const want = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 0], [1, 1, 1]];
    for (let stage = 1; stage <= LAST_STAGE; stage++) {
      const d = deck(stage), [spell, trap, evo] = want[stage - 1];
      expect(d).toHaveLength(40);
      expect(count(d, 'spell') > 0).toBe(!!spell);
      expect(count(d, 'trap') > 0).toBe(!!trap);
      expect(count(d, 'evolution') > 0).toBe(!!evo);
      expect(count(d, 'fusion') > 0).toBe(!!evo);
      expect(d.some(c => c.support)).toBe(false);
      expect(d.some(c => c.level && c.level > 15)).toBe(false);
      expect(d.some(c => c.id === PARTNERS[0])).toBe(true);
    }
  });

  it('keeps element advantage off until the fourth game, without touching the base rules', () => {
    for (const s of [1, 2, 3]) expect(learnCfg(s).elements).toEqual({});
    expect(learnCfg(4).elements).toEqual(DEFAULT_CONFIG.elements);
    expect(DEFAULT_CONFIG.elements).not.toEqual({});
  });

  it('gives the enemy less LP in the very first game only', () => {
    expect(learnFoeLp(1)).toBe(40);
    expect(learnFoeLp(2)).toBeNull();
  });

  it('names what the next game opens', () => {
    expect([2, 3, 4, 5, 6].map(learnNew)).toEqual(['เวท', 'กับดัก', 'ธาตุ', 'วิวัฒนาการและ Fusion', '']);
  });

  it('always puts the partner in the opening hand', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = createGame([deck(1, PARTNERS[1], seed), deck(1, PARTNERS[0], seed + 100)], seed, 0, { cfg: learnCfg(1) });
      const p = g.players[0], total = p.hand.length + p.deck.length, size = p.hand.length;
      placePartner(g, PARTNERS[1]);
      expect(p.hand.some(c => c.id === PARTNERS[1])).toBe(true);
      expect(p.hand).toHaveLength(size);
      expect(p.hand.length + p.deck.length).toBe(total);
    }
  });

  it('plays every stage to the end with the bot on both sides', () => {
    for (let stage = 1; stage <= LAST_STAGE; stage++) {
      const g = createGame([deck(stage), deck(stage, PARTNERS[2], 9)], stage, 0, { cfg: learnCfg(stage), fusionPairs: pairs });
      let n = 0, x = g;
      while (x.winner === null && n++ < 3000) x = act(x, botPick(x, 'normal'));
      expect(x.winner).not.toBeNull();
    }
  });
});

describe('starting partner: every Lv.15 character (owner 2026-12-28)', () => {
  it('lists them all, the three story characters first', () => {
    const ids = partnerChoices(D), all = D.filter(c => c.type === 'character' && c.level === 15).map(c => c.id);
    expect(ids.slice(0, 3)).toEqual(PARTNERS);
    expect([...ids].sort()).toEqual([...all].sort());
  });
  it('any of them is in the learn deck and the opening hand', () => {
    for (const id of partnerChoices(D)) {
      const g = createGame([deck(1, id), deck(1, PARTNERS[0], 3)], 5, 0, { cfg: learnCfg(1) });
      placePartner(g, id);
      expect(g.players[0].hand.some(c => c.id === id)).toBe(true);
    }
  });
});
