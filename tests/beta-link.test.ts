import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { dispatch } from '../src/server/api';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  await svc.createUser('v@x.com', 'password123', 'viewer');
  const tok = async (e: string) => (await svc.login(e, 'password123')).token;
  const call = async (method: string, path: string, t?: string, body?: unknown) => {
    const [p, q = ''] = path.split('?');
    const r = await dispatch(svc, { method, path: p, query: new URLSearchParams(q), headers: t ? { authorization: 'Bearer ' + t } : {}, body: async () => Buffer.from(JSON.stringify(body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
  return { db, call, admin: await tok('a@x.com'), viewer: await tok('v@x.com') };
}

describe('beta test link', () => {
  it('is off by default and a wrong token never passes', async () => {
    const w = await world();
    const st = await w.call('GET', '/api/admin/beta', w.admin);
    expect(st.data.enabled).toBe(false); expect(st.data.token).toMatch(/^[0-9a-f]{32}$/);
    expect((await w.call('GET', '/api/play/beta?token=' + st.data.token)).data.ok).toBe(false);   // right token but switched off
    expect((await w.call('GET', '/api/play/beta?token=nope')).data.ok).toBe(false);
    expect((await w.call('GET', '/api/play/beta')).data.ok).toBe(false);
  });
  it('super_admin can switch it on/off and rotate the token; the old link then dies', async () => {
    const w = await world();
    const t1 = (await w.call('GET', '/api/admin/beta', w.admin)).data.token;
    expect((await w.call('PUT', '/api/admin/beta', w.admin, { enabled: true })).data.enabled).toBe(true);
    expect((await w.call('GET', '/api/play/beta?token=' + t1)).data.ok).toBe(true);
    const r = await w.call('PUT', '/api/admin/beta', w.admin, { regenerate: true });
    expect(r.data.token).not.toBe(t1);
    expect((await w.call('GET', '/api/play/beta?token=' + t1)).data.ok).toBe(false);
    expect((await w.call('GET', '/api/play/beta?token=' + r.data.token)).data.ok).toBe(true);
    await w.call('PUT', '/api/admin/beta', w.admin, { enabled: false });
    expect((await w.call('GET', '/api/play/beta?token=' + r.data.token)).data.ok).toBe(false);
  });
  it('only super_admin can read or change it; the token is never in the audit log', async () => {
    const w = await world();
    expect((await w.call('GET', '/api/admin/beta')).status).toBe(401);
    expect((await w.call('GET', '/api/admin/beta', w.viewer)).status).toBe(403);
    expect((await w.call('PUT', '/api/admin/beta', w.viewer, { enabled: true })).status).toBe(403);
    expect((await w.call('PUT', '/api/admin/beta', w.admin, { enabled: 'yes' })).status).toBe(422);
    expect((await w.call('PUT', '/api/admin/beta', w.admin, {})).status).toBe(422);
    const t = (await w.call('PUT', '/api/admin/beta', w.admin, { enabled: true, regenerate: true })).data.token;
    const log = JSON.stringify((await w.db.query<any>(`SELECT diff FROM audit_log WHERE action='beta.update'`)).rows);
    expect(log).not.toContain(t);
  });
});
