import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { Economy } from '../src/server/economy';
import { Campaign } from '../src/server/campaign';


import { seedPool, legalDeck } from './helpers/seed-pool';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
const deck = legalDeck(seedPool());
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const eco = new Economy(svc), p = await eco.createProfile();
  return { db, rooms: new Rooms(svc), camp: new Campaign(svc), key: p.key, eco };
}
const raw = async (db: any, code: string) => (await db.query(`SELECT status, state, meta, decks, tokens FROM play_rooms WHERE code=$1`, [code])).rows[0];
const endTurn = async (w: any, d: { code: string; token: string }) => { const v: any = await w.rooms.view(d.code, d.token); const t0 = v.game.turn; for (let i = 0; i < 4; i++) { const c: any = await w.rooms.view(d.code, d.token); if (c.game.turn !== t0 || c.game.winner !== null) break; await w.rooms.act(d.code, d.token, { t: 'next' }); } return t0; };
// Owner 2026-12-24: after pressing attack the game froze, then jumped. Every action cost two requests (send, then ask for the result).
describe('an action answers with the new table', () => {
  it('act returns the same view a following poll would, with the other hand still hidden', async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), before: any = await w.rooms.view(d.code, d.token);
    const r: any = await w.rooms.act(d.code, d.token, { t: 'next' });
    expect(r.ok).toBe(true);
    expect(r.view.version).toBe(r.version);
    expect(r.view.version).toBeGreaterThan(before.version);
    expect(r.view.game.players[1].hand.every((c: any) => c.type === 'hidden')).toBe(true);
    const after: any = await w.rooms.view(d.code, d.token);
    expect(after.game.phase).toBe(r.view.game.phase);
    expect(after.game.turn).toBe(r.view.game.turn);
    expect(after.version).toBe(r.view.version);
  }, 120_000);
});
