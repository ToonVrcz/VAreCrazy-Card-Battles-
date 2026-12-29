import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Features } from '../src/server/features';
import { dispatch } from '../src/server/api';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
let db: PGlite, svc: CardService, admin: any, call: any, legacyKey: string;
beforeAll(async () => {
  db = new PGlite(); await migrateUp(db);
  svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  await db.query(`UPDATE cards SET status='published', in_draw=true WHERE card_type IN ('spell','trap') OR (card_type='character' AND level=15)`);
  legacyKey = (await new Economy(svc).createProfile()).key;       // made while the mode was still off
  await new Features(svc).setArena(admin, { enabled: true });
  call = async (method: string, path: string, key: string, body?: unknown) => {
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers: { 'x-player-key': key }, body: async () => Buffer.from(JSON.stringify(body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
}, 120000);
const newKey = async () => (await new Economy(svc).createProfile()).key;
const me = async (key: string) => (await call('GET', '/api/play/me', key)).data;
const chars = async () => (await db.query<any>(`SELECT character_id id FROM cards WHERE card_type='character' AND level=15 AND status='published' ORDER BY 1`)).rows.map(r => r.id);
const total = (inv: Record<string, number>) => Object.values(inv).reduce((a, b) => a + b, 0);

describe('one inventory (owner 2026-12-29)', () => {
  it('a new player has no free base cards; the arena start is their whole inventory: 40 with the partner', async () => {
    const key = await newKey(), all = await chars();
    expect((await me(key)).freeBase).toBe(false);
    expect(total((await me(key)).inventory)).toBe(0);
    const r = await call('POST', '/api/play/arena/start', key);
    expect(r.status).toBe(201);
    const inv = (await me(key)).inventory;
    expect(total(inv)).toBe(40);
    expect(inv[r.data.partner]).toBe(1); expect(all).toContain(r.data.partner);
  });
  it('a player from before keeps every free card and gets no extra copies from starting', async () => {
    const all = await chars();
    expect((await me(legacyKey)).freeBase).toBe(true);
    expect((await call('POST', '/api/play/arena/start', legacyKey, { partner: all[0] })).status).toBe(201);
    expect(total((await me(legacyKey)).inventory)).toBe(0);
    expect((await call('GET', '/api/play/arena', legacyKey)).data.owned).toEqual(all);
    expect((await call('POST', '/api/play/arena/battle', legacyKey)).status).toBe(201);
  });
  it('a new player can only build decks from what they own', async () => {
    const key = await newKey(), all = await chars();
    await call('POST', '/api/play/arena/start', key, { partner: all[0] });
    const inv = (await me(key)).inventory as Record<string, number>;
    const mine = Object.entries(inv).flatMap(([id, n]) => Array(n).fill(id));
    expect(mine).toHaveLength(40);
    expect((await call('POST', '/api/play/rooms', key, { deck: mine })).status).toBe(403);   // full-rules PvP waits for the exam (owner 2026-12-29)
    await call('POST', '/api/play/arena/ready', key);
    expect((await call('POST', '/api/play/rooms', key, { deck: mine })).status).toBe(201);
    const not = all.find(id => !inv[id])!;
    const bad = await call('POST', '/api/play/rooms', key, { deck: [not, ...mine.slice(1)] });
    expect(bad.status).toBe(400);
  });
  it('a new player is not in the war until they say they are ready', async () => {
    const key = await newKey();
    expect((await me(key)).warReady).toBe(false);
    expect((await call('POST', '/api/play/arena/ready', key)).status).toBe(200);
    expect((await me(key)).warReady).toBe(true);
    expect((await me(legacyKey)).warReady).toBe(true);
  });
});
