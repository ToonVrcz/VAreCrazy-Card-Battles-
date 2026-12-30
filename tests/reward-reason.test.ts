// The finished view says WHY a PvP match paid nothing (player report: the box blamed "ended too fast" for every cause).
import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { Economy, ECONOMY } from '../src/server/economy';
import { joinStart } from './room-helpers';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  return { db, eco: new Economy(svc), rooms: new Rooms(svc) };
}
type W = Awaited<ReturnType<typeof world>>;
const setMeta = async (db: any, code: string, f: (m: any) => void) => { const m = (await db.query(`SELECT meta FROM play_rooms WHERE code=$1`, [code])).rows[0].meta; f(m); await db.query(`UPDATE play_rooms SET meta=$2::jsonb WHERE code=$1`, [code, JSON.stringify(m)]); };
const turnTo = async (w: W, a: any, b: any, code: string, turn: number) => {
  for (let i = 0; i < 40; i++) { const g = (await w.db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [code])).rows[0].state; if (g.turn >= turn) return; await w.rooms.act(code, (g.active === 0 ? a : b).token, { t: 'next' }); }
  throw new Error('turn not reached');
};
/** One finished match between two keys: play to the minimum turn, then seat 1 (the joiner) surrenders — the opponent is the confirmed winner. */
async function match(w: W, k0?: string, k1?: string, leaver: 'a' | 'b' = 'b') {
  const a = await w.rooms.create(undefined, undefined, k0), b = await joinStart(w.rooms, a, undefined, undefined, k1);
  await turnTo(w, a, b, a.code, ECONOMY.minTurnsForReward);
  await w.rooms.leave(a.code, leaver === 'a' ? a.token : b.token);
  return a.code;
}
const pts = async (w: W, key: string) => (await w.eco.me(key)) as any;

const why = async (w: W, code: string, t: string) => ((await w.rooms.view(code, t)) as any).noReward;
async function game(w: W, k0?: string, k1?: string, turns = ECONOMY.minTurnsForReward) {
  const a = await w.rooms.create(undefined, undefined, k0), b = await joinStart(w.rooms, a, undefined, undefined, k1);
  await turnTo(w, a, b, a.code, turns);
  await w.rooms.leave(a.code, b.token);
  return { a, b };
}

describe('why a match paid nothing', () => {
  it('tells a short game, the leaver, the pair limit and a missing profile apart; a paid seat gets none', async () => {
    const w = await world(), p1 = await w.eco.createProfile(), p2 = await w.eco.createProfile();
    const short = await game(w, p1.key, p2.key, 1);
    expect(await why(w, short.a.code, short.a.token)).toBe('short');
    const first = await game(w, p1.key, p2.key);
    expect(await why(w, first.a.code, first.a.token)).toBeNull();
    expect(await why(w, first.a.code, first.b.token)).toBe('left');
    for (let i = 1; i < ECONOMY.maxPairMatchesPerDay; i++) await game(w, p1.key, p2.key);
    const over = await game(w, p1.key, p2.key);
    expect(await why(w, over.a.code, over.a.token)).toBe('pair');
    const guest = await game(w, p1.key, undefined);
    expect(await why(w, guest.a.code, guest.a.token)).toBe('profile');
  }, 180000);

  it('tells the daily limit', async () => {
    const w = await world(), p1 = await w.eco.createProfile();
    for (let i = 0; i < ECONOMY.maxRewardedPerDay; i++) await match(w, p1.key, (await w.eco.createProfile()).key);
    const last = await game(w, p1.key, (await w.eco.createProfile()).key);
    expect(await why(w, last.a.code, last.a.token)).toBe('daily');
  }, 180000);
});

describe('game-over box wording', () => {
  it('play.html names each reason the server sends, with the real limits', () => {
    const page = readFileSync('public/play.html', 'utf8');
    const map = page.match(/const NORW=\{([^}]*)\}/)![1];
    for (const k of ['short', 'profile', 'pair', 'daily', 'left']) expect(map).toContain(k + ':');
    expect(map).toContain(`ครบ ${ECONOMY.maxPairMatchesPerDay} แมตช์`);
    expect(map).toContain(`ครบ ${ECONOMY.maxRewardedPerDay} แมตช์`);
    expect(page).toContain('ON.noReward=r.noReward||null');
  });
});
