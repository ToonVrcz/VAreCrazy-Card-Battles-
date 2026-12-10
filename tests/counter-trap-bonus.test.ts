import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { createGame, act, type CardDef, type Game, type Action } from '../src/engine/game';
import { CardService } from '../src/server/service';
import { validateSupport } from '../src/engine/support-registry';

const ch = (id: string): CardDef => ({ id, name: id, type: 'character', level: 15, chain: id.split('-')[0], hp: 50, atk: 30, def: 5, element: 'neutral' });
const trap = (id: string, support?: any): CardDef => ({ id, name: id, type: 'trap', level: null, chain: null, hp: null, atk: null, def: 0, element: null, ...(support ? { support } : {}) });
const counter = (ops: any[]) => trap('CT', { kind: 'trap', link: '', trigger: 'enemy_trap', ops: [{ op: 'negate_trap' }, ...ops] });
const filler = () => Array.from({ length: 30 }, (_, i) => ch(`F${i}-15`));
const run = (g: Game, ...as: Action[]) => as.reduce(act, g);
/** P0 sets the counter, P1 sets TRP-001 (+ a spare trap TRP-002 if asked); P0 attacks and P1's trap fires automatically, then P0's counter answers. */
function play(ops: any[], spare = false) {
  const g0 = createGame([filler(), filler()], 7, 0, { interactive: false });
  g0.players[0].hand = [ch('A-15'), counter(ops)]; g0.players[1].hand = [ch('B-15'), trap('TRP-001'), ...(spare ? [trap('TRP-002')] : [])];
  let g = run(g0, { t: 'summon', hand: 0, slot: 0 }, { t: 'set', hand: 0 }, { t: 'next' }, { t: 'next' });
  g = run(g, { t: 'summon', hand: 0, slot: 0 }, { t: 'set', hand: 0 }, ...(spare ? [{ t: 'set', hand: 0 } as Action] : []), { t: 'next' }, { t: 'next' });
  g = run(g, { t: 'next' });
  return g;
}
describe('counter-trap bonuses', () => {
  it('draw: answering draws a card', () => {
    const g = play([{ op: 'draw', amount: 1 }]), h = play([]);
    const before = h; const a = act(g, { t: 'attack', from: 0, to: 0 }), b = act(before, { t: 'attack', from: 0, to: 0 });
    expect(a.players[0].hand.length).toBe(b.players[0].hand.length + 1);
  });
  it('damage_lp: the enemy loses LP', () => {
    const a = act(play([{ op: 'damage_lp', amount: 15 }]), { t: 'attack', from: 0, to: 0 }), b = act(play([]), { t: 'attack', from: 0, to: 0 });
    expect(a.players[1].lp).toBe(b.players[1].lp - 15);
  });
  it('heal_lp is capped at max LP', () => {
    const a = act(play([{ op: 'heal_lp', amount: 15 }]), { t: 'attack', from: 0, to: 0 });
    expect(a.players[0].lp).toBeLessThanOrEqual(100);
  });
  it('wipe_trap destroys the leftmost remaining enemy trap', () => {
    const a = act(play([{ op: 'wipe_trap' }], true), { t: 'attack', from: 0, to: 0 }), b = act(play([], true), { t: 'attack', from: 0, to: 0 });
    const n = (g: Game) => g.players[1].back.filter(Boolean).length;
    expect(n(a)).toBe(n(b) - 1);
    expect(a.players[1].grave.some(c => c.id === 'TRP-002')).toBe(true);
  });
  it('registry accepts the four new cards and migration 074 inserts them (idempotent, reversible)', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const u = (await svc.login('a@x.com', 'password123')).user;
    expect((await svc.importCards(u, JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8')))).errors).toEqual([]);
    await db.exec(readFileSync('db/migrations/042_counter_trap.up.sql', 'utf8'));
    const UP = readFileSync('db/migrations/074_counter_traps.up.sql', 'utf8');
    await db.exec(UP); await db.exec(UP);
    const rows = (await db.query<any>(`SELECT character_id, support, shop_price_points p, status, media_id FROM cards WHERE character_id IN ('TRP-057','TRP-058','TRP-059','TRP-060') ORDER BY 1`)).rows;
    expect(rows).toHaveLength(4);
    for (const r of rows) { expect(validateSupport(r.support, { cardType: 'trap' }).errors).toEqual([]); expect(r.status).toBe('published'); expect(r.media_id).not.toBeNull(); }
    expect(rows.map(r => r.p)).toEqual([300, 300, 400, 500]);
    await db.exec(readFileSync('db/migrations/074_counter_traps.down.sql', 'utf8'));
    expect((await db.query<any>(`SELECT count(*)::int n FROM cards WHERE character_id='TRP-057'`)).rows[0].n).toBe(0);
  });
});
