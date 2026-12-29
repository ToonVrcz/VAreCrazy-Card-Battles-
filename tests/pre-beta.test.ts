// Fixes from the pre-public-beta audit (2026-12-24).
import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, existsSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { Economy, ECONOMY } from '../src/server/economy';
import { Balance } from '../src/server/balance';
import { dispatch } from '../src/server/api';
import { joinStart } from './room-helpers';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  await svc.createUser('e@x.com', 'password123', 'card_editor');
  const admin = (await svc.login('a@x.com', 'password123')).user, editor = (await svc.login('e@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  return { db, svc, admin, editor, eco: new Economy(svc), rooms: new Rooms(svc) };
}
type W = Awaited<ReturnType<typeof world>>;
async function winAgainstNewAlt(w: W, main: string) {
  const alt = (await w.eco.createProfile()).key, h = await w.rooms.create(undefined, undefined, main), g = await joinStart(w.rooms, h, undefined, undefined, alt);
  for (let i = 0; i < 40; i++) { const s = (await w.db.query<any>(`SELECT state FROM play_rooms WHERE code=$1`, [h.code])).rows[0].state; if (s.turn >= ECONOMY.minTurnsForReward) break; await w.rooms.act(h.code, (s.active === 0 ? h : g).token, { t: 'next' }); }
  await w.rooms.leave(h.code, g.token);
}

describe('ECO-01 reward cap per player per day', () => {
  it('a main account beating fresh alts is paid for at most maxRewardedPerDay matches', async () => {
    const w = await world(), main = (await w.eco.createProfile('main')).key, before = ((await w.eco.me(main)) as any).points;
    for (let i = 0; i < ECONOMY.maxRewardedPerDay + 2; i++) await winAgainstNewAlt(w, main);
    expect(((await w.eco.me(main)) as any).points - before).toBe(ECONOMY.maxRewardedPerDay * ECONOMY.winPoints);
  }, 180000);
});

describe('SEC-06 a closed mode stays closed', () => {
  const get = async (w: W, path: string, headers: any) => (await dispatch(w.svc, { method: 'GET', path, query: new URLSearchParams(), headers, body: async () => Buffer.from('{}') })).status;
  it('preview headers do nothing unless the preview flag is on', async () => {
    const w = await world();
    expect(await get(w, '/api/play/story', { 'x-story-preview': '1' })).toBe(404);
    expect(await get(w, '/api/play/tournaments', { 'x-tournament-preview': '1' })).toBe(404);
    await w.db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);
    expect(await get(w, '/api/play/tournaments', { 'x-tournament-preview': '1' })).toBe(200);
  });
});

describe('ADM-01 published card stats', () => {
  it('a card editor cannot change them; a super admin can', async () => {
    const w = await world();
    const c = (await w.db.query<any>(`SELECT character_id id, atk FROM cards WHERE card_type='character' ORDER BY 1 LIMIT 1`)).rows[0];
    await w.db.query(`UPDATE cards SET status='published' WHERE character_id=$1`, [c.id]);
    const bal = new Balance(w.svc);
    await expect(bal.setStats(w.editor, c.id, { atk: c.atk + 1 })).rejects.toMatchObject({ code: 403 });
    await expect(bal.setStats(w.admin, c.id, { atk: c.atk + 1 })).resolves.toMatchObject({ ok: true });
  });
});

describe('SEC-03 internal files are not deployed', () => {
  it('.vercelignore keeps source, database, docs and notes out of the website', () => {
    expect(existsSync('.vercelignore')).toBe(true);
    const lines = readFileSync('.vercelignore', 'utf8').split('\n').map(s => s.trim());
    for (const p of ['src', 'db', 'docs', 'tests', 'scripts', 'design', 'card-data-export', 'CLAUDE.md', 'HANDOFF-CHATGPT.md']) expect(lines).toContain(p);
    for (const p of ['public', 'assets', 'vercel.json']) expect(lines).not.toContain(p);
  });
});
