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
