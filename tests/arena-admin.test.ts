import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Features } from '../src/server/features';

let db: PGlite, svc: CardService, admin: any;
beforeAll(async () => {
  db = new PGlite(); await migrateUp(db); svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  admin = (await svc.login('a@x.com', 'password123')).user;
}, 60000);

describe('Arena Admin switch', () => {
  it('turns the mode on and off, super_admin only, and reports how many bot games were started', async () => {
    const f = new Features(svc);
    expect((await f.publicFlags()).arena).toBe(false);
    expect(await f.setArena(admin, { enabled: true })).toEqual({ enabled: true });
    expect((await f.publicFlags()).arena).toBe(true);
    await db.query(`INSERT INTO arena_daily(day, games) VALUES ((now() AT TIME ZONE 'Asia/Bangkok')::date, 3), ((now() AT TIME ZONE 'Asia/Bangkok')::date - 5, 4), ((now() AT TIME ZONE 'Asia/Bangkok')::date - 40, 100)`);
    expect(await f.arenaStatus(admin)).toEqual({ enabled: true, today: 3, month: 7 });
    await f.setArena(admin, { enabled: false });
    expect((await f.publicFlags()).arena).toBe(false);
    await expect(f.setArena(admin, { enabled: 'no' as any })).rejects.toThrow();
    await expect(f.setArena({ role: 'viewer' } as any, { enabled: true })).rejects.toThrow();
    await expect(f.arenaStatus({ role: 'viewer' } as any)).rejects.toThrow();
  });
});
