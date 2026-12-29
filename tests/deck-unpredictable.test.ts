// Audit SEC-01: a player must not be able to work out the draw order from the game's start time.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { createGame } from '../src/engine/game';
import { deckFromIds } from '../src/engine/deck-view';
import { joinStart } from './room-helpers';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const rooms = new Rooms(svc), { pool } = await rooms.loadPool(), byId = new Map(pool.map(c => [c.id, c]));
  const deck = pool.filter(c => !c.support && (c.type === 'spell' || c.type === 'trap' || (c.type === 'character' && c.level === 15))).slice(0, 40).map(c => c.id);
  return { db, rooms, byId, deck };
}
const hostCards = async (db: any, code: string) => { const g = (await db.query(`SELECT state FROM play_rooms WHERE code=$1`, [code])).rows[0].state; return [...g.players[0].hand, ...g.players[0].deck].map((c: any) => c.id).join(); };
afterEach(() => vi.restoreAllMocks());

describe('SEC-01 draw order', () => {
  it('two games started at the same instant with the same deck get different orders', async () => {
    const w = await world(); vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    const orders = new Set<string>();
    for (let i = 0; i < 3; i++) { const a = await w.rooms.create(w.deck); await joinStart(w.rooms, a, w.deck); orders.add(await hostCards(w.db, a.code)); }
    expect(orders.size).toBe(3);
  });
  it('replaying the engine with seeds around the start time does not reproduce the hand and deck', async () => {
    const w = await world(), a = await w.rooms.create(w.deck), t0 = Date.now(); await joinStart(w.rooms, a, w.deck); const t1 = Date.now();
    const real = await hostCards(w.db, a.code); let hits = 0;
    for (let t = t0 - 50; t <= t1 + 50; t++) {
      const g = createGame([deckFromIds(w.deck, w.byId), deckFromIds(w.deck, w.byId)], t % 1e9, 0);
      if ([...g.players[0].hand, ...g.players[0].deck].map(c => c.id).join() === real) hits++;
    }
    expect(hits).toBe(0);
  });
});
