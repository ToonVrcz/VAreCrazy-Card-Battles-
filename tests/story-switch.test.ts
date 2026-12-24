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
  await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);   // preview headers need this flag (SEC-06)
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const login = await svc.login('a@x.com', 'password123'), admin = login.user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  const p = await new Economy(svc).createProfile();
  const call = async (method: string, path: string, o: { key?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}) => {
    const headers: any = { ...(o.headers ?? {}) }; if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token;
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(JSON.stringify(o.body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
  return { call, key: p.key, token: (login as any).token as string };
}
describe('Story Mode on/off switch', () => {
  it('starts OFF: public flag false, story API hidden without the preview header, open with it', async () => {
    const w = await world();
    expect((await w.call('GET', '/api/play/features')).data).toMatchObject({ story: false, tournament: false });
    expect((await w.call('GET', '/api/play/story', { key: w.key })).status).toBe(404);
    expect((await w.call('GET', '/api/play/story', { key: w.key, headers: { 'x-story-preview': '1' } })).status).toBe(200);
  }, 60000);
  it('super admin turns it ON for everyone and OFF again; players cannot flip it', async () => {
    const w = await world();
    expect((await w.call('PUT', '/api/admin/story', { key: w.key, body: { enabled: true } })).status).toBeGreaterThanOrEqual(401);
    expect((await w.call('GET', '/api/admin/story', { token: w.token })).data).toEqual({ enabled: false });
    expect((await w.call('PUT', '/api/admin/story', { token: w.token, body: { enabled: true } })).data).toEqual({ enabled: true });
    expect((await w.call('GET', '/api/play/features')).data).toMatchObject({ story: true, tournament: false });
    expect((await w.call('GET', '/api/play/story', { key: w.key })).status).toBe(200);
    await w.call('PUT', '/api/admin/story', { token: w.token, body: { enabled: false } });
    expect((await w.call('GET', '/api/play/story', { key: w.key })).status).toBe(404);
  }, 60000);
  it('rejects a non-boolean value', async () => {
    const w = await world();
    expect((await w.call('PUT', '/api/admin/story', { token: w.token, body: { enabled: 'yes' } })).status).toBe(422);
  }, 60000);
});
