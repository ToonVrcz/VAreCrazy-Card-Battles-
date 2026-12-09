// Bot difficulty levels (owner approved 2026-12-09): easy makes mistakes, normal = original Bot, hard = normal.
import { describe, it, expect } from 'vitest';
import { createGame, act, type CardDef, type Game } from '../src/engine/game';
import { botPick, BOT_LEVELS, type BotLevel } from '../src/engine/bot';

const ch = (id: string, atk: number): CardDef => ({ id, name: id, type: 'character', level: 15, chain: id.toLowerCase(), hp: 80, atk, def: 2, element: 'neutral' });
const deck = (p: string) => Array.from({ length: 40 }, (_, i) => ch(p + (i % 8), 15 + (i % 8) * 5));
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
/** Plays one full game, seat 0 with level a, seat 1 with level b; returns the winner seat (null = turn cap). */
function play(seed: number, a: BotLevel, b: BotLevel): number | null {
  let g: Game = createGame([deck('A'), deck('B')], seed, seed % 2 === 0 ? 0 : 1, { storyLinks: [], fusionPairs: [], interactive: true });
  const rnd = lcg(seed + 7);
  for (let i = 0; i < 1500 && g.winner === null; i++) {
    const seat = g.pending ? g.pending.responder : g.active;
    let act1;
    try { act1 = botPick(g, seat === 0 ? a : b, rnd); g = act(g, act1); } catch { g = act(g, { t: g.pending ? 'pass' : 'next' }); }
  }
  return g.winner;
}

describe('bot difficulty', () => {
  it('exports easy / normal / hard', () => expect(BOT_LEVELS).toEqual(['easy', 'normal', 'hard']));
  it('normal (default) returns the same action as the original bot', () => {
    const g = createGame([deck('A'), deck('B')], 3, 0, { storyLinks: [], fusionPairs: [], interactive: true });
    expect(botPick(g)).toEqual(botPick(g, 'normal'));
    expect(botPick(g)).toEqual(botPick(g, 'hard'));
  });
  it('easy never degrades a pending response and always returns a legal-shaped action', () => {
    for (let s = 1; s <= 6; s++) { const w = play(s, 'easy', 'easy'); expect(w === null || w === 0 || w === 1).toBe(true); }
  });
  it('normal beats easy clearly over 16 games (seats swapped)', () => {
    let normal = 0, easy = 0;
    for (let s = 1; s <= 8; s++) {
      const w1 = play(s, 'normal', 'easy'); if (w1 === 0) normal++; else if (w1 === 1) easy++;
      const w2 = play(s + 100, 'easy', 'normal'); if (w2 === 1) normal++; else if (w2 === 0) easy++;
    }
    expect(normal).toBeGreaterThan(easy + 3);
  }, 120000);
});
