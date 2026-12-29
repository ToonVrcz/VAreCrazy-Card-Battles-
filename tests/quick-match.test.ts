import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const u = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(u, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  return { db, rooms: new Rooms(svc) };
}
describe('Quick Match', () => {
  it('first player opens a public room, second player is paired into it', async () => {
    const { db, rooms } = await world();
    const a = await rooms.quick();
    expect(a.matched).toBe(false);
    expect((await db.query<any>(`SELECT is_public, status FROM play_rooms WHERE code=$1`, [a.code])).rows[0]).toMatchObject({ is_public: true, status: 'waiting' });
    const b = await rooms.quick();
    expect(b.matched).toBe(true); expect(b.code).toBe(a.code); expect(b.seat).toBe(1);
    const c = await rooms.quick();                                       // room is full now -> a new one
    expect(c.matched).toBe(false); expect(c.code).not.toBe(a.code);
  });
});

describe('Emotes', () => {
  it('only fixed ids, only while playing, rate limited, visible in the view', async () => {
    const { db, rooms } = await world();
    const a = await rooms.create(), b = await rooms.join(a.code);
    await expect(rooms.emote(a.code, a.token, 'gg')).rejects.toThrow(/ระหว่างเล่น/);
    await db.query(`UPDATE play_rooms SET status='playing' WHERE code=$1`, [a.code]);
    await expect(rooms.emote(a.code, a.token, '<script>')).rejects.toThrow(/ไม่ถูกต้อง/);
    await rooms.emote(a.code, b.token, 'nice');
    await expect(rooms.emote(a.code, b.token, 'wow')).rejects.toThrow(/ช้าลง/);
    await rooms.emote(a.code, a.token, 'gg');                       // other seat is not limited
    expect((await db.query<any>(`SELECT meta->'emote' e FROM play_rooms WHERE code=$1`, [a.code])).rows[0].e).toMatchObject({ seat: 0, id: 'gg' });
  });
});

describe('Rematch', () => {
  it('needs both players to accept, then restarts the same room with a new match id', async () => {
    const { db, rooms } = await world();
    const { joinStart } = await import('./room-helpers');
    const a = await rooms.create(), b = await joinStart(rooms, a);
    await expect(rooms.rematch(a.code, a.token, true)).rejects.toThrow(/จบแล้ว/);
    await rooms.leave(a.code, b.token);                                          // guest resigns -> finished
    const m0 = (await db.query<any>(`SELECT meta->>'matchId' m FROM play_rooms WHERE code=$1`, [a.code])).rows[0].m;
    expect((await rooms.rematch(a.code, a.token, true)).started).toBe(false);
    expect(((await rooms.view(a.code, a.token)) as any).rematch).toEqual({ you: true, opp: false, declined: false });
    expect(((await rooms.view(a.code, b.token)) as any).rematch).toEqual({ you: false, opp: true, declined: false });
    const r = await rooms.rematch(a.code, b.token, true);
    expect(r.started).toBe(true);
    const row = (await db.query<any>(`SELECT status, meta->>'matchId' m, state IS NOT NULL st FROM play_rooms WHERE code=$1`, [a.code])).rows[0];
    expect(row.status).toBe('playing'); expect(row.m).not.toBe(m0); expect(row.st).toBe(true);
    const v: any = await rooms.view(a.code, a.token); expect(v.game.winner ?? null).toBeNull(); expect(v.rematch).toBeUndefined();
  });
  it('a request expires after 60 s and a decline is visible to the other player', async () => {
    const { db, rooms } = await world();
    const { joinStart } = await import('./room-helpers');
    const a = await rooms.create(), b = await joinStart(rooms, a);
    await rooms.leave(a.code, b.token);
    await rooms.rematch(a.code, a.token, true);
    await db.query(`UPDATE play_rooms SET meta=jsonb_set(meta,'{rematch,0}', to_jsonb(0::bigint)) WHERE code=$1`, [a.code]);
    expect((await rooms.rematch(a.code, b.token, true)).started).toBe(false);   // host's old request no longer counts
    await rooms.rematch(a.code, a.token, false);
    expect(((await rooms.view(a.code, b.token)) as any).rematch).toMatchObject({ you: false, opp: false, declined: true });
  });
});
