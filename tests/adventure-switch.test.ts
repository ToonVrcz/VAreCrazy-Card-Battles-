import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Features } from '../src/server/features';

describe('Adventure Admin switch', () => {
  it('is off by default, super_admin can turn it on, and the public flags show it', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const admin = (await svc.login('a@x.com', 'password123')).user;
    const f = new Features(svc);
    expect((await f.publicFlags()).adventure).toBe(false);
    expect(await f.setAdventure(admin, { enabled: true })).toEqual({ enabled: true });
    expect((await f.publicFlags()).adventure).toBe(true);
    expect((await f.adventureStatus(admin)).enabled).toBe(true);
    await expect(f.setAdventure(admin, { enabled: 'yes' as any })).rejects.toThrow();
    await expect(f.setAdventure({ role: 'viewer' } as any, { enabled: false })).rejects.toThrow();
  }, 60000);
});
