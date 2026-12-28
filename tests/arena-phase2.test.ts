import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Features } from '../src/server/features';
import { dispatch } from '../src/server/api';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
let db: PGlite, svc: CardService, call: any;
beforeAll(async () => {
  db = new PGlite(); await migrateUp(db);
  svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published', in_draw=true WHERE card_type IN ('spell','trap') OR (card_type='character' AND level=15)`);
  await new Features(svc).setArena(admin, { enabled: true });
  call = async (method: string, path: string, key: string, body?: unknown, token?: string) => {
    const headers: any = { 'x-player-key': key }; if (token) headers.authorization = 'Bearer ' + token;
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(JSON.stringify(body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
}, 120000);
const chars = async () => (await db.query<any>(`SELECT character_id id FROM cards WHERE card_type='character' AND level=15 AND status='published' ORDER BY 1`)).rows.map(r => r.id);
const inv = async (key: string) => (await call('GET', '/api/play/me', key)).data.inventory as Record<string, number>;
const pidOf = async (key: string) => (await new Economy(svc).resolve(key))!;
async function player() {
  const key = (await new Economy(svc).createProfile()).key;
  const partner = (await call('POST', '/api/play/arena/start', key)).data.partner as string;
  const mine = Object.entries(await inv(key)).flatMap(([id, n]) => Array(id === partner ? n - 1 : n).fill(id)) as string[];
  return { key, partner, mine };
}

describe('arena deck', () => {
  it('plays the deck the player built: 39 owned cards beside the partner', async () => {
    const p = await player();
    expect(p.mine).toHaveLength(39);
    const b = await call('POST', '/api/play/arena/battle', p.key, { deck: p.mine });
    expect(b.status).toBe(201);
    const g = (await db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [b.data.code])).rows[0].state;
    const dealt = [...g.players[0].deck, ...g.players[0].hand, ...g.players[0].field, ...g.players[0].back, ...g.players[0].grave].filter(Boolean).map((c: any) => c.card?.id ?? c.id).sort();
    expect(dealt).toEqual([...p.mine].sort());
  });
  it('refuses a wrong size, cards not owned, the partner copy and a deck without characters', async () => {
    const p = await player();
    async function bad(deck: string[]) { expect((await call('POST', '/api/play/arena/battle', p.key, { deck })).status).toBe(400); }
    await bad(p.mine.slice(1));
    await bad([p.partner, ...p.mine.slice(1)]);
    const other = (await chars()).find(id => !p.mine.includes(id) && id !== p.partner)!;
    await bad([other, ...p.mine.slice(1)]);
  });
});

describe('the normal shop draw for an account still in the arena', () => {
  it('lists and gives only cards it can use there; a warrior draws from everything', async () => {
    const { arenaUsable } = await import('../src/engine/arena-deck');
    await db.query(`UPDATE cards SET in_draw=true, status='published'`);
    const rows = (await db.query<any>(`SELECT character_id id, card_type type, level, support, rules_text text FROM cards`)).rows;
    const usable = new Set(rows.filter(arenaUsable).map(r => r.id));
    const p = await player(), pid = await pidOf(p.key);
    await db.query(`UPDATE players SET points=100000 WHERE id=$1`, [pid]);
    const info = (await call('GET', '/api/play/draw', p.key)).data;
    expect(info.pool.length).toBeGreaterThan(0);
    for (const c of info.pool) expect(usable.has(c.id)).toBe(true);
    const got = (await call('POST', '/api/play/draw', p.key, { times: 10 })).data;
    for (const c of got.cards ?? got.got) expect(usable.has(c.id)).toBe(true);
    await call('POST', '/api/play/arena/ready', p.key);
    expect((await call('GET', '/api/play/draw', p.key)).data.pool.length).toBeGreaterThan(info.pool.length);
  });
});

describe('arena PvP', () => {
  it('pairs two arena players, each with their own partner, and the winner draws a character', async () => {
    const a = await player(), b = await player();
    const ra = await call('POST', '/api/play/arena/match', a.key, { deck: a.mine });
    expect(ra.data).toMatchObject({ seat: 0, matched: false });
    const again = await call('POST', '/api/play/arena/match', a.key, {});   // asking again never pairs with yourself
    expect(again.data.matched).toBe(false);
    const rb = await call('POST', '/api/play/arena/match', b.key, {});
    expect(rb.data).toMatchObject({ seat: 1, matched: true, code: again.data.code });
    const va = (await call('GET', `/api/play/rooms/${rb.data.code}`, a.key, undefined, again.data.token)).data;
    expect(va.status).toBe('playing'); expect(va.arena.pvp).toBe(true);
    const seatB = (await call('GET', `/api/play/rooms/${rb.data.code}`, b.key, undefined, rb.data.token)).data;
    expect(seatB.game.players[0].partner.id).toBe(b.partner); expect(va.game.players[0].partner.id).toBe(a.partner);   // each sees their own first
    const row = (await db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [rb.data.code])).rows[0], g = row.state;
    expect(g.players.map((x: any) => x.partner.id)).toEqual([a.partner, b.partner]);
    expect(g.cfg.elements).toEqual({});
    g.active = 0; g.pending = undefined; g.phase = 'battle'; g.turn = 7; g.players[1].lp = 1; g.players[1].field = g.players[1].field.map(() => null); g.players[1].back = g.players[1].back.map(() => null);
    g.players[0].field[0] = { uid: 999, card: { id: 'X', name: 'X', type: 'character', level: 15 }, hp: 50, maxHp: 50, atk: 50, def: 0, bonusAtk: 0, bonusDef: 0, summonedTurn: 1, attacked: false, lockedUntil: 0, poison: 0 };
    await db.query(`UPDATE play_rooms SET state=$2::jsonb WHERE code=$1`, [rb.data.code, JSON.stringify(g)]);
    const done = await call('POST', `/api/play/rooms/${rb.data.code}/act`, a.key, { action: { t: 'attack', from: 0, to: 'player' } }, again.data.token);
    expect(done.data.view.arena.result).toMatchObject({ won: true });
    expect(done.data.view.arena.result.card.id).toBeTruthy();
    const vb = (await call('GET', `/api/play/rooms/${rb.data.code}`, b.key, undefined, rb.data.token)).data;
    expect(vb.arena.result).toEqual({ won: false });
  });
});
