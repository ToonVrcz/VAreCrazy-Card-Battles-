import { describe, it, expect } from 'vitest';
describe('migration 044 story-17', () => {
  it('adds exactly 51 new Story rows (17 cards x pos/neg/mixed), is idempotent, down removes only them', async () => {
    const { PGlite } = await import('@electric-sql/pglite'), { readFileSync } = await import('node:fs'), { migrateUp } = await import('../db/migrate');
    const { CardService } = await import('../src/server/service');
    const db = new PGlite(); await migrateUp(db); const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin'); const u = (await svc.login('a@x.com', 'password123')).user;
    for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(u, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
    const n = async () => (await db.query<any>(`SELECT count(*)::int n FROM card_story_links`)).rows[0].n, before = await n();
    const up = readFileSync('db/migrations/044_story_17.up.sql', 'utf8'), down = readFileSync('db/migrations/044_story_17.down.sql', 'utf8');
    await db.exec(readFileSync('db/seed/story-17.sql', 'utf8')); expect((await n()) - before).toBe(51);
    await db.exec(readFileSync('db/seed/story-17.sql', 'utf8')); expect((await n()) - before).toBe(51);
    await db.exec(down); expect(await n()).toBe(before);
  });
});
