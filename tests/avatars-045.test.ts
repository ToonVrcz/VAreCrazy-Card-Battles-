import { describe, it, expect } from 'vitest';
describe('migration 045 avatars for new Lv.15', () => {
  it('adds only missing Lv.15 avatars and is idempotent', async () => {
    const { PGlite } = await import('@electric-sql/pglite'), { readFileSync } = await import('node:fs'), { migrateUp } = await import('../db/migrate');
    const { CardService } = await import('../src/server/service');
    const db = new PGlite(); await migrateUp(db); const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin'); const u = (await svc.login('a@x.com', 'password123')).user;
    for (const f of ['toon-cards.json']) await svc.importCards(u, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
    await db.query(`UPDATE cards SET status='published'`);
    const n = async () => (await db.query<any>(`SELECT count(*)::int n FROM avatars`)).rows[0].n;
    const lv = (await db.query<any>(`SELECT count(*)::int n FROM cards WHERE card_type='character' AND level=15 AND status='published' AND media_id IS NOT NULL`)).rows[0].n;
    const sql = readFileSync('db/migrations/045_avatars_new_lv15.up.sql', 'utf8');
    await db.exec(sql); expect(await n()).toBe(lv); await db.exec(sql); expect(await n()).toBe(lv);
    await db.exec(`DELETE FROM avatars WHERE card_id IN (SELECT character_id FROM cards WHERE character_id LIKE 'B%' LIMIT 2)`);
    const m = await n(); await db.exec(sql); expect(await n()).toBe(lv); expect(lv - m).toBeGreaterThan(0);
  });
});
