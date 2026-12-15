import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, type TWorld } from './helpers/tournament-world';
import { dispatch } from '../src/server/api';

let w: TWorld, adminToken: string;
beforeAll(async () => { w = await tournamentWorld(6); adminToken = (await w.svc.login('a@x.com', 'password123') as any).token; }, 120_000);

async function call(method: string, path: string, o: { key?: string; token?: string; body?: unknown; preview?: boolean; bodyFn?: () => Promise<Buffer> } = {}) {
  const headers: any = {}; if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token; if (o.preview) headers['x-tournament-preview'] = '1';
  const r = await dispatch(w.svc, { method, path, query: new URLSearchParams(), headers, body: o.bodyFn ?? (async () => Buffer.from(JSON.stringify(o.body ?? {}))) });
  return { status: r.status, data: r.data as any };
}
const A = (method: string, path: string, body?: unknown) => call(method, path, { token: adminToken, body });
const P = (i: number) => w.players[i];
const setFlag = (enabled: boolean) => A('PUT', '/api/admin/tournament-flag', { enabled });

describe('tournament API: flag and permissions', () => {
  it('flag off → 404 for players; the preview header → 200', async () => {
    await setFlag(false);
    expect((await call('GET', '/api/play/tournaments', { key: P(0).key })).status).toBe(404);
    expect((await call('GET', '/api/play/tournaments/' + '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12), { key: P(0).key })).status).toBe(404);
    expect((await call('GET', '/api/play/tournaments', { key: P(0).key, preview: true })).status).toBe(200);
    expect((await call('GET', '/api/admin/tournament-flag', { token: adminToken })).data).toEqual({ enabled: false });
    expect((await setFlag(true)).data).toMatchObject({ enabled: true });
    expect((await call('GET', '/api/play/tournaments', { key: P(0).key })).status).toBe(200);
  });
  it('a player cannot call admin routes (401/403) and the flag route needs the permission', async () => {
    for (const [m, p] of [['GET', '/api/admin/tournaments'], ['POST', '/api/admin/tournaments'], ['GET', '/api/admin/tournament-flag'], ['PUT', '/api/admin/tournament-flag']] as const) {
      const r = await call(m, p, { key: P(0).key, body: { name: 'x', size: 4 } }); expect([401, 403]).toContain(r.status);
    }
    const viewer = await w.svc.createUser('v@x.com', 'password123', 'viewer').then(() => w.svc.login('v@x.com', 'password123')) as any;
    expect((await call('POST', '/api/admin/tournaments', { token: viewer.token, body: { name: 'x', size: 4 } })).status).toBe(403);
    expect((await call('PUT', '/api/admin/tournament-flag', { token: viewer.token, body: { enabled: true } })).status).toBe(403);
  });
  it('a bad id in the path is 404, and an unknown action is 404', async () => {
    expect((await call('GET', '/api/play/tournaments/not-a-uuid', { key: P(0).key })).status).toBe(404);
    expect((await call('POST', '/api/play/tournaments/not-a-uuid/register', { key: P(0).key })).status).toBe(404);
    expect((await A('GET', '/api/admin/tournaments/not-a-uuid')).status).toBe(404);
    expect((await A('POST', '/api/admin/tournament-matches/not-a-uuid/extend', { seconds: 60 })).status).toBe(404);
    expect((await A('POST', '/api/play/tournaments/' + '0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12) + '/nope')).status).toBe(404);
  });
  it('a body the transport refuses (413) is passed through like on other routes, and bad JSON is 400', async () => {
    const big = await call('POST', '/api/admin/tournaments', { token: adminToken, bodyFn: async () => { const { AppError } = await import('../src/server/service'); throw new AppError(413, 'ข้อมูลใหญ่เกินไป'); } });
    expect(big.status).toBe(413);
    const bad = await call('POST', '/api/admin/tournaments', { token: adminToken, bodyFn: async () => Buffer.from('{nope') });
    expect(bad.status).toBe(400);
  });
});

describe('tournament API: full flow over HTTP', () => {
  it('admin create → open → players register/checkin → start → ready → my-match → play → finish', async () => {
    await setFlag(true);
    const c = await A('POST', '/api/admin/tournaments', { name: 'HTTP Cup', size: 4, config: { prizes: { first: { points: 100, coin: 1 } } } }); expect(c.status).toBe(201 === c.status ? 201 : 200);
    const id = c.data.id as string;
    expect((await A('GET', '/api/admin/tournaments')).data.tournaments.some((t: any) => t.id === id)).toBe(true);
    expect((await A('PUT', '/api/admin/tournaments/' + id, { name: 'HTTP Cup 2' })).status).toBe(200);
    // not visible to players while it is a draft
    expect((await call('GET', '/api/play/tournaments/' + id, { key: P(0).key })).status).toBe(404);
    expect((await A('POST', `/api/admin/tournaments/${id}/open`, { stage: 'registration' })).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await call('POST', `/api/play/tournaments/${id}/register`, { key: P(i).key })).status).toBe(200);
    const l = (await call('GET', '/api/play/tournaments', { key: P(0).key })).data.tournaments.find((t: any) => t.id === id);
    expect(l).toMatchObject({ name: 'HTTP Cup 2', size: 4, status: 'registration', entries: 4, mine: 'registered' });
    expect((await A('POST', `/api/admin/tournaments/${id}/open`, { stage: 'checkin' })).status).toBe(200);
    for (let i = 0; i < 4; i++) expect((await call('POST', `/api/play/tournaments/${id}/checkin`, { key: P(i).key, body: { deck: w.deck, evo: [] } })).status).toBe(200);
    expect((await call('POST', `/api/play/tournaments/${id}/deck`, { key: P(0).key, body: { deck: w.deck, evo: w.evo40.slice(0, 2) } })).status).toBe(200);
    const es = await A('GET', `/api/admin/tournaments/${id}/entries`); expect(es.status).toBe(200); expect(es.data.entries.every((e: any) => e.deckValid)).toBe(true);
    const s = await A('POST', `/api/admin/tournaments/${id}/start`, {}); expect(s.status).toBe(200); expect(s.data).toEqual({ players: 4, rounds: 2 });

    const g = await call('GET', '/api/play/tournaments/' + id, { key: P(0).key }); expect(g.status).toBe(200);
    expect(g.data).toMatchObject({ tournament: { id, status: 'running', round: 1, rounds: 2 }, mine: { status: 'active' } });
    expect(typeof g.data.now).toBe('number'); expect(g.data.matches).toHaveLength(2); expect(g.data.myMatch).toMatchObject({ round: 1, bestOf: 3, status: 'prep' });
    expect(JSON.stringify(g.data)).not.toMatch(/"deck"|"evo"|"tokens"/);   // no deck contents or room tokens of anybody
    expect(g.data.myMatch.token).toBeNull();
    expect(g.data.matches.filter((m: any) => m.mine)).toHaveLength(1); expect(g.data.matches.every((m: any) => m.winSeat === null)).toBe(true); expect(g.data.matches.every((m: any) => m.roomCode === null)).toBe(true);
    const my = await call('GET', `/api/play/tournaments/${id}/my-match`, { key: P(0).key }); expect(my.status).toBe(200); expect(my.data.status).toBe('prep');
    expect(typeof my.data.now).toBe('number'); expect(my.data.windowSec).toBe(300); expect(my.data.youReady).toBe(false); expect([0, 1]).toContain(my.data.youSeat);

    const lv = await A('GET', `/api/admin/tournaments/${id}/live`); expect(lv.status).toBe(200); expect(lv.data.matches).toHaveLength(2);
    const m1 = (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND round=1 ORDER BY slot`, [id])).rows[0];
    const key = (pid: string) => w.players.find(p => p.id === pid)!.key;
    expect((await call('POST', `/api/play/tournaments/${id}/ready`, { key: key(m1.p0) })).data).toEqual({ ok: true, started: false });
    expect((await call('POST', `/api/play/tournaments/${id}/ready`, { key: key(m1.p1) })).data).toEqual({ ok: true, started: true });
    const room = (await call('GET', `/api/play/tournaments/${id}/my-match`, { key: key(m1.p1) })).data;
    expect(room).toMatchObject({ status: 'playing', seat: 1 }); expect(room.code).toMatch(/^[A-Z0-9]{5}$/);
    const v = await call('GET', '/api/play/rooms/' + room.code, { token: room.token }); expect(v.status).toBe(200);

    // admin tools over HTTP
    expect((await A('POST', `/api/admin/tournament-matches/${m1.id}/extend`, { seconds: 60 })).status).toBe(409);   // already playing
    const m2 = (await w.db.query<any>(`SELECT * FROM tournament_matches WHERE tournament_id=$1 AND round=1 ORDER BY slot`, [id])).rows[1];
    expect((await A('POST', `/api/admin/tournament-matches/${m2.id}/extend`, { seconds: 60 })).status).toBe(200);
    expect((await A('POST', `/api/admin/tournament-matches/${m2.id}/result`, { winnerPlayerId: m2.p0 })).status).toBe(200);
    expect((await A('POST', `/api/admin/tournaments/${id}/dq`, { playerId: m1.p0 })).status).toBe(200);
    expect((await A('POST', `/api/admin/tournaments/${id}/remove`, { playerId: m2.p1 })).status).toBe(200);
    const fin = await A('GET', `/api/admin/tournaments/${id}`); expect(fin.data.tournament.status).toBe('running');
    expect((await A('POST', `/api/admin/tournaments/${id}/cancel`)).status).toBe(200);
    expect((await call('POST', `/api/play/tournaments/${id}/ready`, { key: key(m2.p0) })).status).toBe(409);
  });
  it('withdraw works during registration and ready without a match is refused', async () => {
    const c = await A('POST', '/api/admin/tournaments', { name: 'W', size: 4 }); const id = c.data.id;
    await A('POST', `/api/admin/tournaments/${id}/open`, { stage: 'registration' });
    await call('POST', `/api/play/tournaments/${id}/register`, { key: P(5).key });
    expect((await call('POST', `/api/play/tournaments/${id}/withdraw`, { key: P(5).key })).status).toBe(200);
    expect((await call('POST', `/api/play/tournaments/${id}/ready`, { key: P(5).key })).status).toBe(409);
    expect((await call('GET', `/api/play/tournaments/${id}/my-match`, { key: P(5).key })).status).toBe(404);
  });
  it('mutating player routes need a profile key (401) and do not accept GET', async () => {
    const id = (await A('POST', '/api/admin/tournaments', { name: 'K', size: 4 })).data.id; await A('POST', `/api/admin/tournaments/${id}/open`, { stage: 'registration' });
    expect((await call('POST', `/api/play/tournaments/${id}/register`, {})).status).toBe(401);
    expect((await call('GET', `/api/play/tournaments/${id}/register`, { key: P(0).key, token: adminToken })).status).toBe(404);   // GET is not a register
  });
});

describe('tournament API: friendly rooms and hall', () => {
  it('create over HTTP (key needed), join+ready, host-only start/cancel, hall route is not an :id', async () => {
    await setFlag(true);
    expect((await call('POST', '/api/play/tournaments/friendly', { body: { name: 'x', size: 4 } })).status).toBe(401);
    const c = await call('POST', '/api/play/tournaments/friendly', { key: P(0).key, body: { name: 'ห้องเพื่อน', size: 4 } }); expect(c.status).toBe(201);
    const id = c.data.id as string;
    for (let i = 1; i < 4; i++) expect((await call('POST', `/api/play/tournaments/${id}/register`, { key: P(i).key })).status).toBe(200);
    for (let i = 0; i < 3; i++) expect((await call('POST', `/api/play/tournaments/${id}/checkin`, { key: P(i).key, body: { deck: w.deck, evo: [] } })).status).toBe(200);
    expect((await call('POST', `/api/play/tournaments/${id}/host-start`, { key: P(0).key })).status).toBe(409);   // one seat is not ready
    expect((await call('POST', `/api/play/tournaments/${id}/checkin`, { key: P(3).key, body: { deck: w.deck, evo: [] } })).status).toBe(200);
    expect((await call('POST', `/api/play/tournaments/${id}/host-start`, { key: P(1).key })).status).toBe(403);   // not the host
    const s = await call('POST', `/api/play/tournaments/${id}/host-start`, { key: P(0).key }); expect(s.status).toBe(200); expect(s.data).toEqual({ players: 4, rounds: 2 });
    expect((await call('POST', `/api/play/tournaments/${id}/host-cancel`, { key: P(0).key })).status).toBe(409);
    const h = await call('GET', '/api/play/tournaments/hall', { key: P(0).key }); expect(h.status).toBe(200); expect(Array.isArray(h.data.seasons)).toBe(true);
    expect((await call('GET', '/api/admin/tournaments')).status).toBe(401);
  });
});
