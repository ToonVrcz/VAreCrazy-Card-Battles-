/** War entrance exam (owner 2026-12-29): each lesson teaches one card type, then a game against an easy bot whose deck plays that type. */
import { describe, expect, it } from 'vitest';
import { LESSONS, examCfg, examDeck, examHand, examUsed } from '../src/engine/exam';
import { createGame, act, legalActions, type Game } from '../src/engine/game';
import { DEFAULT_CONFIG } from '../src/engine/config';
import { botPick } from '../src/engine/bot';
import { defs, pairs, story } from '../src/play-entry';

const D = defs as any[];
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const forms = (ids: any[]) => D.filter(c => c.level > 15 && ids.some(x => x.chain === c.chain));
const game = (n: number, seed: number) => {
  const a = examDeck(D, n, seeded(seed), pairs, DATA), b = examDeck(D, n, seeded(seed + 1), pairs, DATA);
  const g = createGame([a, b], seed, 0, { storyLinks: n >= 8 ? (story as any[]) : [], fusionPairs: pairs, interactive: true, cfg: examCfg(n, { ...DEFAULT_CONFIG, synergy: teams }), extras: [forms(a), forms(b)] });
  examHand(g, n, pairs, DATA);
  return g;
};
const isBoard = (c: any) => !!c.support?.ops.some((o: any) => o.op === 'board_element');
const kind: Record<string, (c: any) => boolean> = {
  character: c => c.type === 'character', spell: c => c.type === 'spell' && !c.support, trap: c => c.type === 'trap' && !c.support,
  board: isBoard, signature: c => !!c.support?.link, evolution: c => c.type === 'evolution', fusion: c => c.type === 'fusion',
};

// A small Synergy setup: two teams of four Lv.15 characters (the live teams come from the server's rules).
const lv15 = D.filter(c => c.type === 'character' && c.level === 15);
const teams = { cap: { hp: 14, def: 6, atk: 5 }, groups: { a: [{ min: 2, stat: 'hp' as const, amount: 3, stacks: 1 }], b: [{ min: 2, stat: 'def' as const, amount: 1, stacks: 1 }] },
  members: Object.fromEntries([...lv15.slice(0, 4).map(c => [c.id, ['a']]), ...lv15.slice(4, 8).map(c => [c.id, ['b']])]) };
const DATA = { synergy: teams, story: story as any[] };

describe('war entrance exam', () => {
  it('has one lesson per card type, each with its tutorial chapters, and a final exam', () => {
    expect(LESSONS.map(l => l.use)).toEqual(['character', 'spell', 'trap', 'board', 'signature', 'evolution', 'fusion', 'team', '']);
    expect(LESSONS.slice(0, 7).every(l => l.chapters.length > 0)).toBe(true);
    expect(LESSONS.every(l => l.chapters.length > 0 || l.notes.length > 0)).toBe(true);
    // what the tutorial chapters never covered is written up in a lesson (owner 2026-12-29)
    const text = LESSONS.flatMap(l => l.notes).map(x => x.title + ' ' + x.text).join(' ');
    for (const k of ['ใช้สกิล', 'สวนกลับ', 'ติดตัว', 'ธีม', 'Synergy', 'Story', 'พิษ', 'เด็คหมด', '60']) expect(text).toContain(k);
    const all = LESSONS.flatMap(l => l.chapters);
    expect([...all].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]); // every existing chapter, once
  });

  it('lends a legal 40-card deck that plays the lesson card type, with the lesson card in the opening hand', () => {
    for (let n = 1; n <= LESSONS.length; n++) {
      const use = LESSONS[n - 1].use;
      for (const seed of [3, 11, 29]) {
        const d = examDeck(D, n, seeded(seed), pairs, DATA);
        expect(d).toHaveLength(40);
        const copies = new Map<string, number>(); d.forEach(c => copies.set(c.id, (copies.get(c.id) ?? 0) + 1));
        expect(Math.max(...copies.values())).toBeLessThanOrEqual(3);
        if (use && use !== 'team') expect(d.filter(kind[use]).length).toBeGreaterThanOrEqual(use === 'evolution' || use === 'fusion' ? 3 : 6); // one Evolution and one plain Fusion card exist
        if (use && use !== 'team') expect(game(n, seed).players[0].hand.some(kind[use])).toBe(true);
        if (use === 'team') {   // two of one team and both halves of a story pair are in the opening hand
          const h = game(n, seed).players[0].hand as any[], team = h.flatMap(c => teams.members[c.id] ?? []), chains = h.map(c => c.chain);
          expect(team.some((x, i) => team.indexOf(x) !== i)).toBe(true);
          expect((story as any[]).some(l => chains.includes(l.a) && chains.includes(l.b))).toBe(true);
        }
        // nothing from a later lesson shows up
        if (n < 7) expect(d.some(c => c.type === 'fusion')).toBe(false);
        if (n < 6) expect(d.some(c => c.type === 'evolution')).toBe(false);
        if (n < 5) expect(d.some(c => c.support?.link)).toBe(false);
      }
    }
  });

  it('lets the player actually use the lesson card within a few turns', () => {
    for (let n = 1; n <= LESSONS.length - 1; n++) for (const seed of [3, 11, 29, 47, 71]) {
      let g: Game = game(n, seed), used = false;
      for (let step = 0; step < 300 && !used && g.winner === null; step++) {
        const actor = g.pending ? g.pending.responder : g.active;
        if (actor === 1) { g = act(g, g.pending ? { t: 'pass' } : botPick(g)); }
        else {
          if (g.pending) { g = act(g, { t: 'pass' }); continue; }
          const use = LESSONS[n - 1].use, A = legalActions(g), me = g.players[0];
          const of = (t: string) => A.find((a: any) => a.t === t && kind[use](me.hand[a.hand] ?? {}));
          const mine = use === 'evolution' ? A.find(a => a.t === 'evolve') : use === 'fusion' ? A.find(a => a.t === 'fuse') : use === 'character' ? of('summon') : of('cast') ?? of('set');
          g = act(g, mine ?? A.find(a => a.t === 'summon') ?? { t: 'next' });
        }
        used ||= examUsed(g, n);
      }
      expect({ n, seed, used }).toEqual({ n, seed, used: true });
    }
  });

  it('does not count the bot using the card', () => {
    const g = game(2, 5);
    g.events = [{ id: 1, turn: 1, t: 'cast', p: 1, card: D.find(kind.spell).name }] as any;
    expect(examUsed(g, 2)).toBe(false);
    g.events![0].p = 0;
    expect(examUsed(g, 2)).toBe(true);
    expect(examUsed(g, 9)).toBe(true); // the final exam only asks for a win
    expect(examUsed(g, 8)).toBe(false); // no team bonus and no story on the field yet
  });
});
