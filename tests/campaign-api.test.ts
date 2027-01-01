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
async function world(all = false) {
  const db = new PGlite(); await migrateUp(db);
  await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);   // preview headers need this flag (SEC-06)
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  if (all) { for (const f of ['signature-cards', 'element-cards', 'signature-cards-b', 'counter-trap', 'draw-cards']) await db.exec(readFileSync(`db/seed/${f}.sql`, 'utf8')); await db.exec("UPDATE cards SET status='published' WHERE support IS NOT NULL"); }
  const p = await new Economy(svc).createProfile();
  const call = async (method: string, path: string, o: { key?: string; token?: string; body?: unknown; raw?: string } = {}) => {
    const headers: any = { 'x-story-preview': '1' }; if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token;
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(o.raw ?? JSON.stringify(o.body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
  return { call, key: p.key, db };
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

describe('LALAPING story over the API', () => {
  it('is listed after Follow You, opens, and its fixed opening duel starts', async () => {
    const w = await world(true), l = await w.call('GET', '/api/play/story', { key: w.key }); expect(l.data.stories.map((x: any) => x.id)).toEqual(['follow-you', 'lalaping', 'satoshi']);
    const g = await w.call('GET', '/api/play/story/lalaping', { key: w.key }); expect(g.status).toBe(200); expect(g.data.script.chapters[0].nodes.some((n: any) => n.interludes?.length === 2)).toBe(true);
    const q = await w.call('POST', '/api/play/story/lalaping/duel', { key: w.key, body: { duel: 'lp-thomas', deck } }); expect(q.status, JSON.stringify(q.data)).toBe(201);
    const d = await w.call('POST', '/api/play/story/lalaping/duel', { key: w.key, body: { duel: 'lp-opening-feaw' } }); expect(d.status, JSON.stringify(d.data)).toBe(201);
    // the same shop cards in the player's OWN deck are still refused when they are not owned
    const lent = JSON.parse(readFileSync('db/story/lalaping.json', 'utf8')).duels[0].playerDeck; const no = await w.call('POST', '/api/play/story/lalaping/duel', { key: w.key, body: { duel: 'lp-thomas', deck: lent } }); expect(no.status).toBe(400);
  }, 120000);
});

describe('fixed opening decks', () => {
  it.each([['follow-you', 'opening-godwa'], ['lalaping', 'lp-opening-feaw'], ['satoshi', 'st-opening-point']])('%s deals exactly the author\'s deck to a new player', async (story, duel) => {
    const w = await world(true), want = [...JSON.parse(readFileSync(`db/story/${story}.json`, 'utf8')).duels.find((d: any) => d.id === duel).playerDeck].sort();
    const d = await w.call('POST', `/api/play/story/${story}/duel`, { key: w.key, body: { duel } }); expect(d.status, JSON.stringify(d.data)).toBe(201);
    const p = (await w.db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [d.data.code])).rows[0].state.players[0];
    const got = [...p.deck, ...p.hand, ...p.grave].map((c: any) => c.id).sort(); expect(got.filter((id: string) => !want.includes(id))).toEqual([]);
    expect(got.length).toBeGreaterThanOrEqual(35);
  }, 120000);
});
