import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { dispatch } from '../src/server/api';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
let db: PGlite, svc: CardService, call: any;
beforeAll(async () => {
  db = new PGlite(); await migrateUp(db);
  await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);
  svc = new CardService(db, '/tmp/vcz-test-storage');
  await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('arena', true)`);   // accounts made now are new arena players
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  for (const f of ['signature-cards', 'element-cards', 'counter-trap', 'draw-cards']) await db.exec(readFileSync(`db/seed/${f}.sql`, 'utf8'));
  await db.query(`UPDATE cards SET status='published', in_draw=true WHERE card_type IN ('spell','trap') OR (card_type='character' AND level=15)`);
  call = async (method: string, path: string, o: { key?: string; token?: string; body?: unknown; preview?: boolean } = {}) => {
    const headers: any = o.preview === false ? {} : { 'x-arena-preview': '1' };
    if (o.key) headers['x-player-key'] = o.key; if (o.token) headers.authorization = 'Bearer ' + o.token;
    const r = await dispatch(svc, { method, path, query: new URLSearchParams(), headers, body: async () => Buffer.from(JSON.stringify(o.body ?? {})) });
    return { status: r.status, data: r.data as any };
  };
}, 120000);
const newKey = async () => (await new Economy(svc).createProfile()).key;
const lv15 = async () => (await db.query<any>(`SELECT character_id id FROM cards WHERE card_type='character' AND level=15 AND status='published' ORDER BY 1`)).rows.map(r => r.id);
const pidOf = async (key: string) => (await new Economy(svc).resolve(key))!;
/** Ends the running battle: the bot loses on the player's next action. */
async function win(key: string, b: any) {
  const row = (await db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [b.code])).rows[0], g = row.state;
  g.active = 0; g.pending = undefined; g.phase = 'battle'; g.turn = 5; g.players[1].lp = 1; g.players[1].field = g.players[1].field.map(() => null); g.players[1].back = g.players[1].back.map(() => null);
  g.players[0].field[0] = { uid: 999, card: { id: 'X', name: 'X', type: 'character', level: 15 }, hp: 50, maxHp: 50, atk: 50, def: 0, bonusAtk: 0, bonusDef: 0, summonedTurn: 1, attacked: false, lockedUntil: 0, poison: 0 };
  await db.query(`UPDATE play_rooms SET state=$2::jsonb WHERE code=$1`, [b.code, JSON.stringify(g)]);
  return call('POST', `/api/play/rooms/${b.code}/act`, { token: b.token, body: { action: { t: 'attack', from: 0, to: 'player' } } });
}

describe('arena API', () => {
  it('is closed while the switch is off and there is no preview header', async () => {
    expect((await (async () => { await db.query(`UPDATE feature_flags SET enabled=false WHERE key='arena'`); const r = await call('GET', '/api/play/arena', { key: await newKey(), preview: false }); await db.query(`UPDATE feature_flags SET enabled=true WHERE key='arena'`); return r; })()).status).toBe(404);
  });
  it('plays with generic spells and traps, without board, Signature or evolution cards', async () => {
    const { arenaPool } = await import('../src/server/arena');
    const ids = (await arenaPool(db as any)).map(c => c.id);
    expect(ids).toContain('SPL-052');   // generic data-driven spell
    expect(ids).toContain('SPL-001');   // plain spell
    expect(ids).toContain('TRP-004');   // "summons or fuses": still works here
    for (const no of ['SPL-011', 'TRP-011', 'SPL-036', 'TRP-025', 'TRP-005']) expect(ids).not.toContain(no);
  });
  it('a new player gets a random partner and 40 cards, once; nothing is chosen', async () => {
    const key = await newKey(), all = await lv15();
    let s = (await call('GET', '/api/play/arena', { key })).data;
    expect(s.started).toBe(false); expect(s.characters).toEqual(all);
    expect((await call('POST', '/api/play/arena/battle', { key })).status).toBe(409);
    const r = await call('POST', '/api/play/arena/start', { key, body: { partner: 'SPL-001' } });   // whatever is sent is ignored
    expect(r.status).toBe(201);
    const partner = r.data.partner; expect(all).toContain(partner);
    expect(r.data.cards).toHaveLength(40);
    const counts = new Map<string, number>(); for (const id of r.data.cards) counts.set(id, (counts.get(id) ?? 0) + 1);
    const chars = [...counts.keys()].filter(id => all.includes(id));
    expect(chars.length).toBeGreaterThanOrEqual(Math.min(16, all.length - 1));
    for (const id of chars) expect(counts.get(id)).toBe(1);
    expect(chars).toContain(partner);
    for (const n of counts.values()) expect(n).toBeLessThanOrEqual(3);
    const tiers = new Map((await db.query<any>(`SELECT character_id id, draw_tier tier FROM cards`)).rows.map(r => [r.id, r.tier]));
    const of = (t: string) => (r.data.cards as string[]).filter(id => !all.includes(id) && tiers.get(id) === t).length;
    expect(of('legendary')).toBeLessThanOrEqual(1); expect(of('epic')).toBeLessThanOrEqual(2); expect(of('rare')).toBeLessThanOrEqual(4);
    s = (await call('GET', '/api/play/arena', { key })).data;
    expect(s).toMatchObject({ started: true, partner });
    expect((await call('POST', '/api/play/arena/start', { key })).status).toBe(409);
  });
  it('the partner is not always the same', async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 8; i++) seen.add((await call('POST', '/api/play/arena/start', { key: await newKey() })).data.partner);
    expect(seen.size).toBeGreaterThan(1);
  });
  it('the partner can change to an owned character only', async () => {
    const key = await newKey(), all = await lv15();
    const first = (await call('POST', '/api/play/arena/start', { key })).data.partner;
    expect((await call('PUT', '/api/play/arena/partner', { key, body: { partner: 'SPL-001' } })).status).toBe(400);
    const owned = (await call('GET', '/api/play/arena', { key })).data.owned as string[];
    const not = all.find(id => !owned.includes(id));
    if (not) expect((await call('PUT', '/api/play/arena/partner', { key, body: { partner: not } })).status).toBe(403);
    const other = owned.find(id => id !== first)!;
    expect((await call('PUT', '/api/play/arena/partner', { key, body: { partner: other } })).status).toBe(200);
    expect((await call('GET', '/api/play/arena', { key })).data).toMatchObject({ partner: other });
  });
  it('winning against the server bot draws one character; a duplicate pays Point, at most 200 a day', async () => {
    const key = await newKey(), all = await lv15();
    const started = (await call('POST', '/api/play/arena/start', { key })).data.partner;
    const b = (await call('POST', '/api/play/arena/battle', { key })).data;
    const view = (await call('GET', '/api/play/rooms/' + b.code, { token: b.token })).data;
    expect(view.arena).toBeTruthy(); expect(view.game.players[0].partner.effect.kind).toBeTruthy(); expect(view.game.players[0].partner).toMatchObject({ id: started });
    expect(view.game.cfg.elements).toEqual({});
    const before = (await call('GET', '/api/play/arena', { key })).data.owned.length;
    const done = await win(key, b); expect(done.status).toBe(200);
    const res = done.data.view.arena.result;
    expect(res.won).toBe(true); expect(all).toContain(res.card.id);
    const after = (await call('GET', '/api/play/arena', { key })).data.owned.length;
    expect(after).toBe(before + (res.card.dup ? 0 : 1));
    // everything owned: every win is a duplicate and Point stops at the daily cap
    const pid = await pidOf(key);
    for (const id of all) await db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO NOTHING`, [pid, id]);
    const pts = async () => (await db.query<any>(`SELECT points FROM players WHERE id=$1`, [pid])).rows[0].points;
    await db.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'arena_refund',195,0,'x')`, [pid]);
    const p0 = await pts();
    const d2 = await win(key, (await call('POST', '/api/play/arena/battle', { key })).data);
    expect(d2.data.view.arena.result.card.dup).toBe(true);
    expect(d2.data.view.arena.result.card.refund).toBeLessThanOrEqual(5);
    expect(await pts()).toBeLessThanOrEqual(p0 + 5 + 10);   // capped refund + the win
  });
  it('counts the bot games of the day', async () => {
    const n = async () => (await db.query<any>(`SELECT COALESCE(sum(games),0)::int n FROM arena_daily`)).rows[0].n;
    const key = await newKey(), all = await lv15(), before = await n();
    await call('POST', '/api/play/arena/start', { key, body: { partner: all[0] } });
    await call('POST', '/api/play/arena/battle', { key });
    expect(await n()).toBe(before + 1);
  });
  it('a bot win pays 10 Point, at most 100 a day; a loss pays nothing', async () => {
    const key = await newKey(), all = await lv15();
    await call('POST', '/api/play/arena/start', { key, body: { partner: all[0] } });
    const pid = await pidOf(key), pts = async () => (await db.query<any>(`SELECT points FROM players WHERE id=$1`, [pid])).rows[0].points;
    const fight = async () => (await win(key, (await call('POST', '/api/play/arena/battle', { key })).data)).data.view.arena.result;
    const p0 = await pts(), first = await fight();
    expect(first.points).toBe(10);
    expect(await pts()).toBe(p0 + 10 + (first.card.refund ?? 0));
    await db.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,'arena_win',85,0,'x')`, [pid]);
    expect((await fight()).points).toBe(5);
    expect((await fight()).points).toBe(0);
    const b = (await call('POST', '/api/play/arena/battle', { key })).data, before = await pts();
    await call('POST', `/api/play/rooms/${b.code}/leave`, { token: b.token });
    expect(await pts()).toBe(before);
  });
  it('an account with every free card gets the 10 Point only: its draws are all duplicates and pay nothing', async () => {
    const key = await newKey(), pid = await pidOf(key);
    await db.query(`UPDATE players SET free_base=true WHERE id=$1`, [pid]);
    await call('POST', '/api/play/arena/start', { key });
    const p0 = (await db.query<any>(`SELECT points FROM players WHERE id=$1`, [pid])).rows[0].points;
    const res = (await win(key, (await call('POST', '/api/play/arena/battle', { key })).data)).data.view.arena.result;
    expect(res.card).toMatchObject({ dup: true, refund: 0 });
    expect(res.points).toBe(10);
    expect((await db.query<any>(`SELECT points FROM players WHERE id=$1`, [pid])).rows[0].points).toBe(p0 + 10);
  });
  it('leaving a battle gives no card', async () => {
    const key = await newKey(), all = await lv15();
    await call('POST', '/api/play/arena/start', { key, body: { partner: all[0] } });
    const b = (await call('POST', '/api/play/arena/battle', { key })).data, n = (await call('GET', '/api/play/arena', { key })).data.owned.length;
    await call('POST', `/api/play/rooms/${b.code}/leave`, { token: b.token });
    expect((await call('GET', '/api/play/arena', { key })).data.owned.length).toBe(n);
  });
  it('a player from before the mode has every character and gets no extra cards', async () => {
    const key = await newKey(), all = await lv15(), pid = await pidOf(key);
    await db.query(`UPDATE players SET free_base=true WHERE id=$1`, [pid]);
    const s = (await call('GET', '/api/play/arena', { key })).data;
    expect(s.started).toBe(false); expect(s.owned).toEqual(all);
    const r = await call('POST', '/api/play/arena/start', { key });
    expect(r.status).toBe(201); expect(r.data.cards).toHaveLength(0);
    expect((await call('POST', '/api/play/arena/battle', { key })).status).toBe(201);
  });
});
