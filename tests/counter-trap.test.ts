import { describe, it, expect } from 'vitest';
import { createGame, act, type CardDef, type Game, type Action } from '../src/engine/game';
import { validateSupport } from '../src/engine/support-registry';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';

const ch = (id: string, level: number): CardDef => ({ id, name: id, type: 'character', level, chain: id.split('-')[0], hp: 50, atk: 30, def: 5, element: 'neutral' });
const trap = (id: string, o: Partial<CardDef> = {}): CardDef => ({ id, name: id, type: 'trap', level: null, chain: null, hp: null, atk: null, def: 0, element: null, ...o });
const COUNTER = trap('TRP-036', { support: { kind: 'trap', link: '', ops: [{ op: 'negate_trap' }], trigger: 'enemy_trap' } as any });
const filler = () => Array.from({ length: 30 }, (_, i) => ch(`FILL${i}-15`, 15));
const run = (g: Game, ...as: Action[]) => as.reduce(act, g);
/** P1 sets the counter-trap on turn 1, P2 sets TRP-001 (cancels an attack) on turn 2; P1 is ready to attack on turn 3. */
const ready = (interactive: boolean, withCounter = true): Game => {
  const g0 = createGame([filler(), filler()], 7, 0, { interactive });
  g0.players[0].hand = [ch('A-15', 15), ...(withCounter ? [COUNTER] : [])]; g0.players[1].hand = [ch('B-15', 15), trap('TRP-001')];
  let g = run(g0, { t: 'summon', hand: 0, slot: 0 }, ...(withCounter ? [{ t: 'set', hand: 0 } as Action] : []), { t: 'next' }, { t: 'next' });
  g = run(g, { t: 'summon', hand: 0, slot: 0 }, { t: 'set', hand: 0 }, { t: 'next' }, { t: 'next' });
  return run(g, { t: 'next' });
};

describe('counter-trap (trap answers a trap)', () => {
  it('interactive: the attacker may cancel the enemy trap, so the attack goes through', () => {
    let g = act(ready(true), { t: 'attack', from: 0, to: 0 });
    expect(g.pending).toMatchObject({ responder: 1, event: 'on_attack' });
    g = act(g, { t: 'respond', back: 0 });                                   // P2 fires TRP-001
    expect(g.pending).toMatchObject({ responder: 0, event: 'enemy_trap', options: [0] });
    g = act(g, { t: 'respond', back: 0 });                                   // P1 answers with the counter-trap
    expect(g.pending).toBeUndefined();
    expect(g.players[1].field[0]!.hp).toBeLessThan(50);                      // TRP-001 was negated: the attack was NOT cancelled
    expect(g.players[1].grave.some(c => c.id === 'TRP-001')).toBe(true);
    expect(g.players[0].grave.some(c => c.id === 'TRP-036')).toBe(true);
    expect(g.log.some(l => l.includes('ถูกยกเลิก'))).toBe(true);
  });
  it('interactive: passing lets the enemy trap work normally', () => {
    let g = act(ready(true), { t: 'attack', from: 0, to: 0 });
    g = run(g, { t: 'respond', back: 0 }, { t: 'pass' });
    expect(g.pending).toBeUndefined(); expect(g.players[1].field[0]!.hp).toBe(50);   // attack cancelled by TRP-001
    expect(g.players[0].back[0]!.card.id).toBe('TRP-036');                          // counter-trap still set
  });
  it('no counter-trap set: no extra question', () => {
    let g = act(ready(true, false), { t: 'attack', from: 0, to: 0 });
    g = act(g, { t: 'respond', back: 0 });
    expect(g.pending).toBeUndefined(); expect(g.players[1].field[0]!.hp).toBe(50);
  });
  it('non-interactive game: the counter-trap fires automatically', () => {
    const g = act(ready(false), { t: 'attack', from: 0, to: 0 });
    expect(g.pending).toBeUndefined(); expect(g.players[1].field[0]!.hp).toBeLessThan(50);
    expect(g.players[0].grave.some(c => c.id === 'TRP-036')).toBe(true);
  });
  it('replay is deterministic', () => {
    const a = run(ready(true), { t: 'attack', from: 0, to: 0 }, { t: 'respond', back: 0 }, { t: 'respond', back: 0 });
    const b = run(ready(true), { t: 'attack', from: 0, to: 0 }, { t: 'respond', back: 0 }, { t: 'respond', back: 0 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('counter-trap config', () => {
  it('validates as a field-level trap; trigger and op must go together; spells cannot use it', () => {
    expect(validateSupport({ kind: 'trap', link: '', ops: [{ op: 'negate_trap' }], trigger: 'enemy_trap' }).errors).toEqual([]);
    expect(validateSupport({ kind: 'trap', link: '', ops: [{ op: 'negate_trap' }], trigger: 'enemy_attack' }).errors.join()).toMatch(/enemy_trap/);
    expect(validateSupport({ kind: 'trap', link: 'k', ops: [{ op: 'heal', who: 'link', amount: 5 }], trigger: 'enemy_trap' }).errors.join()).toMatch(/enemy_trap/);
    expect(validateSupport({ kind: 'spell', link: '', ops: [{ op: 'negate_trap' }] }).errors.length).toBeGreaterThan(0);
  });
});

describe('migration 042 (TRP-036)', () => {
  const up = readFileSync('db/migrations/042_counter_trap.up.sql', 'utf8'), down = readFileSync('db/migrations/042_counter_trap.down.sql', 'utf8');
  const seed: any[] = JSON.parse(readFileSync('db/seed/counter-trap.json', 'utf8'));
  it('seed config is valid and the migration adds the card once, then rolls back; no-op on an empty database', async () => {
    expect(seed.length).toBe(1); expect(validateSupport(seed[0].support, { cardType: 'trap' }).errors).toEqual([]);
    const empty = new PGlite(); await migrateUp(empty); await empty.exec(up);
    expect((await empty.query<any>(`SELECT count(*)::int n FROM cards WHERE character_id='TRP-036'`)).rows[0].n).toBe(0);
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const u = (await svc.login('a@x.com', 'password123')).user;
    expect((await svc.importCards(u, JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8')))).errors).toEqual([]);
    await db.exec(up); await db.exec(up);
    const r = (await db.query<any>(`SELECT status, shop_price_points p, support FROM cards WHERE character_id='TRP-036'`)).rows;
    expect(r.length).toBe(1); expect(r[0]).toMatchObject({ status: 'published', p: 300 }); expect(r[0].support.trigger).toBe('enemy_trap');
    await db.exec(down);
    expect((await db.query<any>(`SELECT count(*)::int n FROM cards WHERE character_id='TRP-036'`)).rows[0].n).toBe(0);
  });
});
