import { describe, it, expect } from 'vitest';
import { seedPool, legalDeck } from './helpers/seed-pool';
import { validateTournamentDeck, normalizeCardRules, DEFAULT_CARD_RULES } from '../src/engine/tournament-rules';
import { warnSteps, dueStep, PREP, BETWEEN, GRACE_MS } from '../src/engine/tournament-time';
import type { CardDef } from '../src/engine/game';

const pool = seedPool(), main = legalDeck(pool);
const forms = (lv: number) => [...pool.values()].filter(c => c.type === 'character' && c.level === lv);
const owned = new Map([...pool.values()].filter(c => (c.level ?? 0) > 15).map(c => [c.id, 3] as [string, number]));
// the seed has no Lv.99 card: add one so the cap on 99 is tested too
const l99: CardDef = { ...forms(70)[0], id: 'TEST-099', name: 'TEST-LV99', level: 99 };
const withL99 = new Map(pool); withL99.set(l99.id, l99);
const ownedL99 = new Map(owned); ownedL99.set(l99.id, 3);

describe('tournament deck rules', () => {
  it('default rules reject a Lv.70 form in the evo deck, naming the card and level', () => {
    const f = forms(70)[0];
    const err = validateTournamentDeck(main, [f.id], pool, owned, DEFAULT_CARD_RULES);
    expect(err).toContain(f.name); expect(err).toContain('Lv.70');
  });
  it('default rules reject a Lv.99 form', () => {
    const err = validateTournamentDeck(main, [l99.id], withL99, ownedL99, DEFAULT_CARD_RULES);
    expect(err).toContain('Lv.99');
  });
  it('Lv.40 form is accepted with defaults', () => {
    expect(validateTournamentDeck(main, [forms(40)[0].id], pool, owned, DEFAULT_CARD_RULES)).toBeNull();
  });
  it('maxLevel 15 rejects every evolved form', () => {
    expect(validateTournamentDeck(main, [forms(40)[0].id], pool, owned, { ...DEFAULT_CARD_RULES, maxLevel: 15 })).toContain('Lv.40');
  });
  it('maxLevel 70 accepts Lv.70', () => {
    expect(validateTournamentDeck(main, [forms(70)[0].id], pool, owned, { ...DEFAULT_CARD_RULES, maxLevel: 70 })).toBeNull();
  });
  it('banned card is rejected in the main deck and in the evo deck, with the name not the id', () => {
    const b = main[0], f = forms(40)[0];
    const e1 = validateTournamentDeck(main, [], pool, owned, { ...DEFAULT_CARD_RULES, banned: [b] });
    expect(e1).toContain(pool.get(b)!.name); expect(e1).not.toContain(b);
    const e2 = validateTournamentDeck(main, [f.id], pool, owned, { ...DEFAULT_CARD_RULES, banned: [f.id] });
    expect(e2).toContain(f.name);
  });
  it('maxEvoCards 1 rejects 2 evo cards', () => {
    const ids = forms(40).slice(0, 2).map(c => c.id);
    expect(validateTournamentDeck(main, ids, pool, owned, { ...DEFAULT_CARD_RULES, maxEvoCards: 1 })).toContain('เด็คอีโว');
  });
  it('empty or null evo deck is valid and is not auto-filled', () => {
    expect(validateTournamentDeck(main, [], pool, owned, DEFAULT_CARD_RULES)).toBeNull();
    expect(validateTournamentDeck(main, null, pool, owned, DEFAULT_CARD_RULES)).toBeNull();
  });
  it('an illegal main deck still fails with the normal validateDeck message', () => {
    expect(validateTournamentDeck(main.slice(0, 39), [], pool, owned, DEFAULT_CARD_RULES)).toContain('40');
  });
  it('normalizeCardRules clamps and dedupes', () => {
    const r = normalizeCardRules({ maxLevel: 50, maxEvoCards: 99, banned: ['a', 'a', 'b', 7] });
    expect(r.maxLevel).toBe(40); expect(r.maxEvoCards).toBe(15); expect(r.banned).toEqual(['a', 'b']);
    expect(normalizeCardRules({ maxLevel: 70 }).maxLevel).toBe(70);
    expect(normalizeCardRules(undefined)).toEqual(DEFAULT_CARD_RULES);
  });
});

describe('tournament time steps', () => {
  it('warnSteps by window length', () => {
    expect(warnSteps(300)).toEqual([120, 60, 30]);
    expect(warnSteps(120)).toEqual([60, 30]);
    expect(warnSteps(60)).toEqual([30, 10]);
    expect(warnSteps(15)).toEqual([10]);
  });
  it('dueStep returns each step once, smallest due step first', () => {
    expect(dueStep(119, 300, null)).toBe(120);
    expect(dueStep(119, 300, 120)).toBeNull();
    expect(dueStep(29, 300, 60)).toBe(30);
    expect(dueStep(200, 300, null)).toBeNull();
    expect(dueStep(9, 60, 30)).toBe(10);
  });
  it('constants match the spec', () => {
    expect(PREP).toEqual({ min: 60, max: 900, def: 300 });
    expect(BETWEEN).toEqual({ min: 15, max: 300, def: 60 });
    expect(GRACE_MS).toBe(5000);
  });
});
