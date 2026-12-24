import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { dispatch } from '../src/server/api';
import { seedPool, legalDeck } from './helpers/seed-pool';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
const deck = legalDeck(seedPool());
async function world() {
  const db = new PGlite(); await migrateUp(db);
  await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);   // preview headers need this flag (SEC-06)
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  const p = await new Economy(svc).createProfile();
  const call = async (method: string, path: string, o: { key?: string; token?: string; body?: unknown; raw?: string } = {}) => {
    const headers: any = { 'x-story-preview': '1' }; if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token;
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(o.raw ?? JSON.stringify(o.body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
  return { call, key: p.key };
}
describe('story API', () => {
  it('GET /api/play/story without a key is 401 with a Thai message', async () => {
    const w = await world(), r = await w.call('GET', '/api/play/story'); expect(r.status).toBe(401); expect(String(r.data.error ?? r.data.message ?? JSON.stringify(r.data))).toMatch(/[ก-๙]/);
  }, 60000);
  it('list -> get -> start duel -> view -> act round trip works over dispatch', async () => {
    const w = await world(), l = await w.call('GET', '/api/play/story', { key: w.key }); expect(l.status).toBe(200); expect(l.data.stories[0].id).toBe('follow-you');
    const g = await w.call('GET', '/api/play/story/follow-you', { key: w.key }); expect(g.status).toBe(200); expect(g.data.script.duels.length).toBe(7);
    const d = await w.call('POST', '/api/play/story/follow-you/duel', { key: w.key, body: { duel: 'pk', deck } }); expect(d.status).toBe(201); expect(d.data.seat).toBe(0);
    const v = await w.call('GET', '/api/play/rooms/' + d.data.code, { token: d.data.token }); expect(v.status).toBe(200); expect(v.data.campaign.duel).toBe('pk');
    const a = await w.call('POST', `/api/play/rooms/${d.data.code}/act`, { token: d.data.token, body: { action: { t: 'next' } } }); expect(a.status).toBe(200);
  }, 120000);
  it('unknown story is 404, unknown duel is 404, bad JSON body is 400', async () => {
    const w = await world();
    expect((await w.call('GET', '/api/play/story/nope', { key: w.key })).status).toBe(404);
    expect((await w.call('POST', '/api/play/story/follow-you/duel', { key: w.key, body: { duel: 'nope', deck } })).status).toBe(404);
    expect((await w.call('POST', '/api/play/story/follow-you/duel', { key: w.key, raw: '{bad' })).status).toBe(400);
  }, 60000);
  it('the public script response never contains enemy decks', async () => {
    const w = await world(), t = JSON.stringify((await w.call('GET', '/api/play/story/follow-you', { key: w.key })).data);
    expect(t).not.toContain('PIKACHU-015'); expect(t).not.toContain('"deck"'); expect(t).not.toContain('playerDeck'); expect(t).not.toContain('SKYMOON-015');
  }, 60000);
});
