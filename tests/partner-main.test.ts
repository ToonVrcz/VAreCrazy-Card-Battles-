import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Rooms } from '../src/server/rooms';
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
const lv15 = async () => (await db.query<any>(`SELECT character_id id FROM cards WHERE card_type='character' AND level=15 AND status='published' ORDER BY 1`)).rows.map(r => r.id);
/** Partner and ultimate in the main PvP game (owner 2026-12-30): each seat gets the partner chosen in the arena, else one of its own characters. */
const account = async () => { // an account from before the arena: it has the starter cards
  await db.query(`UPDATE feature_flags SET enabled=false WHERE key='arena'`); const k = (await new Economy(svc).createProfile()).key; await db.query(`UPDATE feature_flags SET enabled=true WHERE key='arena'`); return k; };
const stateOf = async (code: string) => (await db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [code])).rows[0].state;
async function game(a: string, b: string) {
  const room = (await call('POST', '/api/play/rooms', { key: a, body: {} })).data;
  const guest = (await call('POST', `/api/play/rooms/${room.code}/join`, { key: b, body: {} })).data;
  await call('POST', `/api/play/rooms/${room.code}/ready`, { token: guest.token, body: { ready: true } });
  const s = await call('POST', `/api/play/rooms/${room.code}/start`, { token: room.token, body: {} });
  expect(s.status).toBeLessThan(300);
  return stateOf(room.code);
}
const chainCards = (p: any) => [...p.deck, ...p.hand].filter((c: any) => c.type === 'character' && c.level === 15).map((c: any) => c.id);

describe('partner in the main PvP game', () => {
  it('uses the partner chosen in the arena, and gives one from the own deck to a player who never chose', async () => {
    const a = await account(), b = await account(), want = (await lv15())[3];
    expect((await call('POST', '/api/play/arena/start', { key: a, body: {} })).status).toBeLessThan(300);
    expect((await call('PUT', '/api/play/arena/partner', { key: a, body: { partner: want } })).status).toBeLessThan(300);
    const g = await game(a, b);
    expect(g.players[0].partner).toMatchObject({ id: want, points: 0 });
    expect(g.players[0].partner.effect.kind).toBeTruthy();
    expect(chainCards(g.players[1])).toContain(g.players[1].partner.id);
  });

  it('keeps the partner of a running game when the player picks another one (owner 2026-12-30: no change during a match)', async () => {
    const a = await account(), b = await account(), [one, two] = await lv15();
    for (const k of [a, b]) { await call('POST', '/api/play/arena/start', { key: k, body: {} }); await call('PUT', '/api/play/arena/partner', { key: k, body: { partner: one } }); }
    for (const mode of [undefined, 'arena']) {
      await call('PUT', '/api/play/arena/partner', { key: a, body: { partner: one } });
      const room = (await call('POST', '/api/play/rooms', { key: a, body: { mode } })).data, guest = (await call('POST', `/api/play/rooms/${room.code}/join`, { key: b, body: {} })).data;
      await call('POST', `/api/play/rooms/${room.code}/ready`, { token: guest.token, body: { ready: true } });
      expect((await call('POST', `/api/play/rooms/${room.code}/start`, { token: room.token, body: {} })).status).toBeLessThan(300);
      expect((await call('PUT', '/api/play/arena/partner', { key: a, body: { partner: two } })).status).toBeLessThan(300);
      await call('GET', `/api/play/rooms/${room.code}`, { token: room.token });
      expect((await stateOf(room.code)).players[0].partner.id).toBe(one);
    }
  });

  it('story duels: my chosen partner, and the boss is its own partner', async () => {
    const a = await account(), [one] = await lv15();
    await call('POST', '/api/play/arena/start', { key: a, body: {} }); await call('PUT', '/api/play/arena/partner', { key: a, body: { partner: one } });
    const pid = (await db.query<any>(`SELECT player_id id FROM arena_players WHERE partner=$1 ORDER BY 1`, [one])).rows.map(r => r.id), rooms = new Rooms(svc);
    const me = await new Economy(svc).resolveRequired(a); expect(pid).toContain(me);
    const script = JSON.parse(readFileSync('db/story/follow-you.json', 'utf8')), all = (await rooms.loadPool()).pool, has = new Set(all.map(c => c.id));
    const duels = script.duels.filter((d: any) => !d.playerDeck && has.has(d.enemyCard)); expect(duels.length).toBeGreaterThan(0);
    for (const d of duels) {
      const deck = [...all.filter(c => c.type === 'character' && c.level === 15), ...all.filter(c => c.type === 'spell' || c.type === 'trap')].filter(c => !c.support).slice(0, 40).map(c => c.id);
      const r = await rooms.createCampaign({ pid: me, deck: undefined, evo: undefined, duel: { ...d, deck, evo: undefined }, storyId: 'follow-you' }), g = await stateOf(r.code), boss = all.find(c => c.id === d.enemyCard)!;
      expect(g.players[0].partner.id).toBe(one);
      expect(g.players[1].partner.id).toBe(boss.level === 15 ? boss.id : all.find(c => c.type === 'character' && c.level === 15 && c.chain === boss.chain)!.id);
    }
  });

  it('tournaments: both seats have a partner and it stays the same for every game of the match', async () => {
    const a = await account(), b = await account(), [one, two] = await lv15(), eco = new Economy(svc), rooms = new Rooms(svc);
    await call('POST', '/api/play/arena/start', { key: a, body: {} }); await call('PUT', '/api/play/arena/partner', { key: a, body: { partner: one } });
    const players = [await eco.resolveRequired(a), await eco.resolveRequired(b)] as [string, string], world = await rooms.loadPool();
    const free = world.pool.filter(c => !c.support && (c.type === 'spell' || c.type === 'trap' || (c.type === 'character' && c.level === 15)));
    const m = [...free.filter(c => c.type === 'character').slice(0, 25), ...free.filter(c => c.type !== 'character').slice(0, 15)].map(c => c.id); expect(m.length).toBe(40);   // one copy each: every account from before the arena has these
    const decks = [{ m, e: null }, { m, e: null }] as any;
    const code = await db.transaction(tx => rooms.createTournamentRoom(tx as any, { tid: 't', matchId: 'm', players, decks, turnMs: null, gameNo: 1, world }));
    const g1 = await stateOf(code), foe = g1.players[1].partner.id;
    expect(g1.players[0].partner.id).toBe(one); expect(foe).toBeTruthy();
    await call('PUT', '/api/play/arena/partner', { key: a, body: { partner: two } });   // changed between two games of the same match
    for (const gameNo of [2, 3]) {
      await db.query(`UPDATE play_rooms SET status='finished' WHERE code=$1`, [code]);
      await db.transaction(tx => rooms.startTournamentGame(tx as any, code, { first: 0, gameNo, decks, world }));
      const g = await stateOf(code); expect(g.players[0].partner).toMatchObject({ id: one, points: 0 }); expect(g.players[0].partner.used).toBeFalsy(); expect(g.players[1].partner.id).toBe(foe);
    }
    const next = await db.transaction(tx => rooms.createTournamentRoom(tx as any, { tid: 't', matchId: 'm2', players, decks, turnMs: null, gameNo: 1, world }));
    expect((await stateOf(next)).players[0].partner.id).toBe(two);   // the next match uses the new choice
  });

  it('gives no partner while the arena is switched off', async () => {
    const a = await account(), b = await account();
    await db.query(`UPDATE feature_flags SET enabled=false WHERE key='arena'`);
    const g = await game(a, b);
    await db.query(`UPDATE feature_flags SET enabled=true WHERE key='arena'`);
    expect(g.players[0].partner).toBeUndefined();
    expect(g.players[1].partner).toBeUndefined();
  });
});
