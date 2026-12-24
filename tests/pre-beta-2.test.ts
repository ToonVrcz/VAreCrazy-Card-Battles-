// Second batch of audit fixes: SEC-02, SEC-04, SEC-05, ADM-02, LOG-01.
import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, PROFILE_LIMITS } from '../src/server/economy';
import { ROOM } from '../src/server/rooms';
import { cleanEvent } from '../src/server/analytics';
import { dispatch } from '../src/server/api';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const eco = new Economy(svc);
  const rq = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(JSON.stringify(body ?? {})) });
  return { db, svc, eco, rq };
}
const via = (client: string, peer = '10.0.0.1') => ({ 'x-forwarded-for': client, 'cf-connecting-ip': peer });

describe('SEC-02 signup flood', () => {
  it('one player address is limited without blocking other players', async () => {
    const w = await world();
    for (let i = 0; i < PROFILE_LIMITS.perIpPerHour; i++) expect((await w.rq('POST', '/api/play/profile', {}, via('1.1.1.1'))).status).toBe(201);
    expect((await w.rq('POST', '/api/play/profile', {}, via('1.1.1.1'))).status).toBe(429);
    expect((await w.rq('POST', '/api/play/profile', {}, via('2.2.2.2'))).status).toBe(201);
  });
  it('a direct caller who forges the forwarded address is still capped by their real one, below the global ceiling', async () => {
    const w = await world(); let made = 0;
    for (let i = 0; i < PROFILE_LIMITS.perPeerPer10Min + 5; i++) if ((await w.rq('POST', '/api/play/profile', {}, via(`9.9.${i >> 8}.${i & 255}`, '66.6.6.6'))).status === 201) made++;
    expect(made).toBe(PROFILE_LIMITS.perPeerPer10Min);
    expect(PROFILE_LIMITS.perPeerPer10Min).toBeLessThan(PROFILE_LIMITS.globalPer10Min);
    expect((await w.rq('POST', '/api/play/profile', {}, via('3.3.3.3'))).status).toBe(201);
  }, 120000);
});

describe('SEC-05 admin lockout', () => {
  const login = (w: any, password: string, h: Record<string, string>) => w.rq('POST', '/api/login', { email: 'a@x.com', password }, h).then((r: any) => r.status);
  it('wrong passwords from one address do not lock the owner out from another', async () => {
    const w = await world();
    for (let i = 0; i < 8; i++) await login(w, 'nope-nope', via('6.6.6.6'));
    expect(await login(w, 'password123', via('6.6.6.6'))).toBe(429);
    expect(await login(w, 'password123', via('1.2.3.4'))).toBe(200);
  });
  it('rotating the forwarded header from one real address is still stopped', async () => {
    const w = await world(); let last = 0;
    for (let i = 0; i < 40; i++) last = await login(w, 'nope-nope', via(`5.5.5.${i}`, '66.6.6.6'));
    expect(last).toBe(429);
    expect(await login(w, 'password123', via('1.2.3.4'))).toBe(200);
  }, 60000);
});

describe('SEC-04 rooms', () => {
  it('one address can only keep a few rooms waiting', async () => {
    const w = await world();
    const { readFileSync } = await import('node:fs');
    const admin = (await w.svc.login('a@x.com', 'password123')).user;
    for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await w.svc.importCards(admin, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
    for (let i = 0; i < ROOM.waitingPerClient; i++) expect((await w.rq('POST', '/api/play/rooms', {}, via('7.7.7.7'))).status).toBe(201);
    expect((await w.rq('POST', '/api/play/rooms', {}, via('7.7.7.7'))).status).toBe(429);
    expect((await w.rq('POST', '/api/play/rooms', {}, via('8.8.8.8'))).status).toBe(201);
  });
});

describe('ADM-02 suspend and rename', () => {
  it('a suspended player is refused until restored, and a bad name can be replaced', async () => {
    const w = await world(), k = (await w.eco.createProfile('หยาบคาย')).key;
    const id = (await w.db.query<any>(`SELECT id FROM players`)).rows[0].id;
    const token = (await w.svc.login('a@x.com', 'password123')).token, auth = { authorization: `Bearer ${token}` };
    expect((await w.rq('PUT', `/api/admin/players/${id}`, { banned: true, name: 'ผู้เล่น' }, auth)).status).toBe(200);
    expect((await w.rq('GET', '/api/play/me', undefined, { 'x-player-key': k })).status).toBe(403);
    expect((await w.eco.adminPlayers())[0]).toMatchObject({ name: 'ผู้เล่น', banned: true });
    await w.rq('PUT', `/api/admin/players/${id}`, { banned: false }, auth);
    expect((await w.rq('GET', '/api/play/me', undefined, { 'x-player-key': k })).status).toBe(200);
    expect((await w.rq('PUT', `/api/admin/players/${id}`, { banned: true })).status).toBe(401);
  });
});

describe('LOG-01 error detail', () => {
  it('keeps a short cleaned message and position, without links or long secrets', () => {
    const e = cleanEvent({ name: 'client_error', session: 'abcdefgh12', props: { code: 'js', msg: "TypeError: x is null at https://a.b/c?k=1 " + 'f'.repeat(48), at: 'play:120:7' } })!;
    expect(e.props.msg).toBe('TypeError: x is null at [url] [hex]'); expect(e.props.at).toBe('play:120:7');
    expect(String(cleanEvent({ name: 'client_error', session: 'abcdefgh12', props: { msg: 'a'.repeat(500) } })!.props.msg).length).toBeLessThanOrEqual(120);
    expect(cleanEvent({ name: 'battle_started', session: 'abcdefgh12', props: { msg: 'free text' } })!.props.msg).toBeUndefined();
  });
});
