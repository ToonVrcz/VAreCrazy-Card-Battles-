import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { dispatch } from '../src/server/api';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const login = await svc.login('a@x.com', 'password123'), admin = login.user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const p = await new Economy(svc).createProfile();
  const call = async (method: string, path: string, o: { key?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}) => {
    const headers: any = { ...(o.headers ?? {}) }; if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token;
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(JSON.stringify(o.body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
  return { call, key: p.key, token: (login as any).token as string };
}
describe('Story enemy decks in Admin', () => {
  it('lists seeded decks + Lv15 characters, rejects bad decks, saves a new deck, and delete it', async () => {
    const w = await world();
    const l = (await w.call('GET', '/api/admin/story-decks', { token: w.token })).data;
    expect(l.decks.map((d: any) => d.key)).toContain('final-godwa');
    expect(l.decks.find((d: any) => d.key === 'final-godwa').bonusLp).toBe(100);
    expect(l.chars.length).toBeGreaterThan(30);
    expect((await w.call('GET', '/api/admin/story-decks', { key: w.key })).status).toBeGreaterThanOrEqual(401);
    const ids = l.chars.slice(0, 14).map((c: any) => c.id), mine = [...ids.slice(0, 13).flatMap((i: string) => [i, i, i]), ids[13]], pk = { ...l.decks.find((d: any) => d.key === 'pk'), deck: mine, evo: [] };
    const put = (k: string, body: any) => w.call('PUT', '/api/admin/story-decks/' + k, { token: w.token, body });
    expect((await put('pk', { ...pk, deck: mine.slice(1) })).status).toBe(422);                    // 39 cards
    expect((await put('pk', { ...pk, evo: ['LALAPING-040'] })).status).toBe(422);                  // another character's form
    expect((await put('pk', { ...pk, level: 'insane' })).status).toBe(422);
    expect((await put('Bad Key', pk)).status).toBe(404);
    const ok = await put('pk-copy', { ...pk, name: 'ทดสอบ', level: 'easy', bonusDraw: 1 });
    expect(ok.data, JSON.stringify(ok.data)).toMatchObject({ ok: true });
    expect((await w.call('GET', '/api/admin/story-decks', { token: w.token })).data.decks.find((d: any) => d.key === 'pk-copy').level).toBe('easy');
    expect((await w.call('DELETE', '/api/admin/story-decks/pk-copy', { token: w.token })).status).toBe(200);
  }, 120000);
});

describe('Story deck library (migration 079)', () => {
  it('every Lv15 character in the test pool that has a library row has easy/normal/hard decks of 40 valid cards', async () => {
    const w = await world();
    const l = (await w.call('GET', '/api/admin/story-decks', { token: w.token })).data;
    const tee = ['tee-easy', 'tee-normal', 'tee-hard'].map(k => l.decks.find((d: any) => d.key === k));
    expect(tee.map((d: any) => d.level)).toEqual(['easy', 'normal', 'hard']);
    for (const d of l.decks) { expect(d.deck.length, d.key).toBe(40); const c: Record<string, number> = {}; for (const i of d.deck) c[i] = (c[i] ?? 0) + 1; expect(Math.max(...Object.values(c)), d.key).toBeLessThanOrEqual(3); }
    expect(tee[0].evo).toEqual(['TEE-040', 'TEE-040', 'TEE-040']);
    expect(l.decks.filter((d: any) => /-(easy|normal|hard)$/.test(d.key)).length).toBe(144);
  }, 120000);
});
