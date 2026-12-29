/** Owner 2026-12-29: PvP is chosen by rule set (easy arena game / full war game); the war modes are locked on the server until the exam or "ready"; arena PvP has
 *  the daily limits of war PvP. QA 2026-12-29: a guest who missed one poll must still see the game start; a Draft card is never in the game. */
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Rooms } from '../src/server/rooms';
import { dispatch } from '../src/server/api';

let db: PGlite, svc: CardService, admin: any, token: string;
const call = async (method: string, path: string, o: { key?: string; token?: string; body?: unknown } = {}) => {
  const [p, q = ''] = path.split('?'), headers: any = {}; if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token;
  const r = await dispatch(svc, { method, path: p, query: new URLSearchParams(q), headers, body: async () => Buffer.from(JSON.stringify(o.body ?? {})) });
  return { status: r.status, data: r.data as any };
};
const flag = (k: string, on: boolean) => db.query(`INSERT INTO feature_flags(key, enabled) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET enabled=$2`, [k, on]);
/** A new account that has drawn its 40 cards (still locked out of the war). */
const rookie = async (draw = true) => { const p = await new Economy(svc).createProfile(); if (draw) expect((await call('POST', '/api/play/arena/start', { key: p.key })).status).toBe(201); return { key: p.key, id: p.id }; };
const state = async (code: string) => (await db.query<any>(`SELECT status, state, meta, version FROM play_rooms WHERE code=$1`, [code])).rows[0];
beforeAll(async () => {
  db = new PGlite(); await migrateUp(db); svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin'); const l = await svc.login('a@x.com', 'password123'); admin = l.user; token = l.token;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
  await db.query(`UPDATE cards SET status='published', in_draw=true`);
  for (const k of ['arena', 'story', 'tournament']) await flag(k, true);
}, 120000);
beforeEach(async () => { await db.query('DELETE FROM play_rooms'); });

const arenaRoom = async (a: { key: string }, b: { key: string }, start = true) => {
  const h = await call('POST', '/api/play/rooms', { key: a.key, body: { mode: 'arena' } }); expect(h.status).toBe(201);
  const g = await call('POST', `/api/play/rooms/${h.data.code}/join`, { key: b.key, body: {} }); expect(g.status).toBe(200);
  if (start) { await call('POST', `/api/play/rooms/${h.data.code}/ready`, { token: g.data.token, body: { ready: true } }); expect((await call('POST', `/api/play/rooms/${h.data.code}/start`, { token: h.data.token })).status).toBe(200); }
  return { code: h.data.code as string, a: h.data.token as string, b: g.data.token as string };
};

describe('arena PvP rooms', () => {
  it('two new players play with the arena rules, their own cards and both partners', async () => {
    const a = await rookie(), b = await rookie(), r = await arenaRoom(a, b), { state: g, meta } = await state(r.code);
    expect(meta.mode).toBe('arena'); expect(g.players.map((p: any) => !!p.partner)).toEqual([true, true]); expect(g.cfg.elements).toEqual({});
    for (const [s, p] of [[0, a], [1, b]] as const) {
      const own = new Set((await db.query<any>(`SELECT card_id FROM player_cards WHERE player_id=$1`, [p.id])).rows.map(x => x.card_id));
      expect([...g.players[s].hand, ...g.players[s].deck].every((c: any) => own.has(c.id))).toBe(true);
    }
    const v = await call('GET', `/api/play/rooms/${r.code}`, { token: r.b }); expect(v.data.arena).toEqual({ pvp: true, room: true });
  });
  it('the lobby and the public list say which rules a room uses; war quick match never lands in an arena room', async () => {
    const a = await rookie(), h = await call('POST', '/api/play/rooms', { key: a.key, body: { mode: 'arena', public: true } });
    expect((await call('GET', `/api/play/rooms/${h.data.code}`, { token: h.data.token })).data.room.mode).toBe('arena');
    expect((await call('GET', '/api/play/rooms/public')).data.rooms[0].mode).toBe('arena');
    const w = await rookie(); await call('POST', '/api/play/arena/ready', { key: w.key });
    const q = await call('POST', '/api/play/rooms/quick', { key: w.key, body: {} }); expect(q.data.matched).toBe(false); expect(q.data.code).not.toBe(h.data.code);
  });
  it('needs drawn cards, and refuses a deck the player does not own', async () => {
    const no = await rookie(false); expect((await call('POST', '/api/play/rooms', { key: no.key, body: { mode: 'arena' } })).status).toBe(409);
    const a = await rookie(), all = (await db.query<any>(`SELECT character_id id FROM cards WHERE level=15 ORDER BY 1 LIMIT 39`)).rows.map(x => x.id);
    expect((await call('POST', '/api/play/rooms', { key: a.key, body: { mode: 'arena', arenaDeck: all } })).status).toBe(400);
  });
  it('rematch starts another arena game', async () => {
    const r = await arenaRoom(await rookie(), await rookie()); await call('POST', `/api/play/rooms/${r.code}/leave`, { token: r.b });
    for (const t of [r.a, r.b]) expect((await call('POST', `/api/play/rooms/${r.code}/rematch`, { token: t, body: { accept: true } })).status).toBe(200);
    const s = await state(r.code); expect(s.status).toBe('playing'); expect(s.meta.arena.pvp).toBe(true); expect(s.state.players.every((p: any) => p.partner)).toBe(true);
  });
  it('pays like war PvP: 3 wins a day against the same player, 10 a day in all', async () => {
    const a = await rookie(), win = async (b: { key: string }) => { const r = await arenaRoom(a, b); await db.query(`UPDATE play_rooms SET state=jsonb_set(state,'{turn}','7') WHERE code=$1`, [r.code]);
      await call('POST', `/api/play/rooms/${r.code}/leave`, { token: r.b }); return (await call('GET', `/api/play/rooms/${r.code}`, { token: r.a })).data.arena.result; };
    const same = await rookie(), got = []; for (let i = 0; i < 4; i++) got.push(await win(same));
    expect(got.map(x => !!x.card)).toEqual([true, true, true, false]); expect(got[3].capped).toBe(true);
    let n = 3; for (let i = 0; i < 9; i++) if ((await win(await rookie())).card) n++;
    expect(n).toBe(10);
    expect(JSON.stringify((await call('GET', '/api/play/ledger?limit=100', { key: a.key })).data)).not.toMatch(/arena_pvp/);
  }, 60000);
});

describe('the war is locked on the server', () => {
  const doors = async (key?: string) => {
    const story = await call('GET', '/api/play/story', { key }), out: Record<string, number> = {};
    out.create = (await call('POST', '/api/play/rooms', { key, body: {} })).status;
    out.quick = (await call('POST', '/api/play/rooms/quick', { key, body: {} })).status;
    out.story = (await call('POST', '/api/play/story/follow-you/duel', { key, body: { duel: 'opening-godwa' } })).status;
    out.cup = (await call('POST', '/api/play/tournaments/friendly', { key, body: { name: 'cup', size: 4 } })).status;
    expect(story.status).toBeLessThan(500); return out;
  };
  it('a new account is refused everywhere until it is ready; no account is no way around', async () => {
    const a = await rookie(); expect(await doors(a.key)).toEqual({ create: 403, quick: 403, story: 403, cup: 403 });
    expect((await doors(undefined)).create).toBe(401);
    const old = await rookie(); await call('POST', '/api/play/arena/ready', { key: old.key });
    const h = await call('POST', '/api/play/rooms', { key: old.key, body: {} });
    expect((await call('POST', `/api/play/rooms/${h.data.code}/join`, { key: a.key, body: {} })).status).toBe(403);   // an invite link is no way around either
    const t = await call('POST', '/api/play/tournaments/friendly', { key: old.key, body: { name: 'cup', size: 4 } });
    expect((await call('POST', `/api/play/tournaments/${t.data.id}/register`, { key: a.key })).status).toBe(403);
    await call('POST', '/api/play/arena/ready', { key: a.key }); const d = await doors(a.key); expect(Object.values(d).every(s => s < 300)).toBe(true);
  });
  it('accounts from before the arena, and a closed arena, are not affected', async () => {
    await flag('arena', false); const p = await new Economy(svc).createProfile(); expect((await call('POST', '/api/play/rooms', { body: {} })).status).toBe(201); await flag('arena', true);
    expect((await call('POST', '/api/play/rooms', { key: p.key, body: {} })).status).toBe(201);
  });
});

describe('QA fixes', () => {
  it('NT-06: a guest whose last poll was before "ready" still gets the game after the start', async () => {
    const rooms = new Rooms(svc); await flag('arena', false);
    const h = await rooms.create(), g = await rooms.join(h.code), seen = ((await rooms.view(h.code, g.token)) as any).version;
    await rooms.ready(h.code, g.token, true); await rooms.start(h.code, h.token);
    const v = (await rooms.view(h.code, g.token, seen)) as any; expect(v.unchanged).toBeUndefined(); expect(v.game).toBeTruthy(); expect(v.version).toBeGreaterThan(seen); await flag('arena', true);
  });
  it('a card that was never published is not in rooms, decks or the shop', async () => {
    const src = (await call('GET', '/api/cards', { token })).data.find((c: any) => c.character_id === '1GOKU-015'), full = (await call('GET', '/api/cards/' + src.id, { token })).data;
    for (const [id, level] of [['QATEST-015', 15], ['QATEST-040', 40]] as const) expect((await call('POST', '/api/cards', { token, body: { character_id: id, name: 'QA', card_type: 'character', level, hp: 40, atk: 20, def: 5, chain_key: 'QATEST', chain_name: 'QATEST', element: 'fire', race: full.race, class: full.class, media_id: full.media_id, effects: full.effects } })).status).toBe(201);
    expect((await new Rooms(svc).loadPool()).pool.some(c => c.id.startsWith('QATEST'))).toBe(false);
    const p = await rookie(); await db.query(`UPDATE players SET points=9999 WHERE id=$1`, [p.id]);
    expect((await call('GET', '/api/play/shop', { key: p.key })).data.items.some((c: any) => c.id === 'QATEST-040')).toBe(false);
    expect((await call('POST', '/api/play/shop/buy', { key: p.key, body: { cardId: 'QATEST-040' } })).status).toBe(404);
  });
  it('a published card taken back to Draft keeps its published numbers and abilities in the game until it is published again', async () => {
    const pool = async () => (await new Rooms(svc).loadPool()).pool.find(c => c.id === '1GOKU-015')!, before = await pool();
    const row = (await call('GET', '/api/cards', { token })).data.find((c: any) => c.character_id === '1GOKU-015');
    await db.query(`UPDATE cards SET def=def+1 WHERE id=$1`, [row.id]);                                 // changed in place, as migrations do
    expect((await call('POST', `/api/cards/${row.id}/status`, { token, body: { to: 'draft' } })).status).toBe(200);
    const full = (await call('GET', '/api/cards/' + row.id, { token })).data;
    expect((await call('PUT', '/api/cards/' + row.id, { token, body: { ...full, hp: 999, effects: [] } })).status).toBe(200);
    expect(await pool()).toEqual({ ...before, def: before.def! + 1 });
    await db.query(`UPDATE cards SET status='archived' WHERE id=$1`, [row.id]); expect(await pool()).toBeUndefined();
    await db.query(`UPDATE cards SET status='draft' WHERE id=$1`, [row.id]);
    for (const to of ['in_review', 'approved', 'published']) expect((await call('POST', `/api/cards/${row.id}/status`, { token, body: { to } })).status).toBe(200);
    expect((await pool()).hp).toBe(999);
  });
});
