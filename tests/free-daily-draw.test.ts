import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';

const setup = async () => {
  const db = new PGlite(); await migrateUp(db);
  const eco = new Economy(new CardService(db, '/tmp/vcz-free-draw-test'));
  await db.exec(readFileSync('db/seed/draw-cards.sql', 'utf8'));
  const { key } = await eco.createProfile('tester');
  return { db, eco, key };
};

describe('free daily draw', () => {
  it('first free draw of the day costs 0 Point and gives one card; second is refused', async () => {
    const { eco, key, db } = await setup();
    expect((await eco.drawInfo(key)).freeAvailable).toBe(true);
    const before = (await eco.me(key)).points, r = await eco.draw(key, 1, true);
    expect(r.cards).toHaveLength(1); expect(r.spent).toBe(0);
    expect((await eco.me(key)).points).toBeGreaterThanOrEqual(before);   // only a duplicate refund can add Point
    expect((await db.query(`SELECT 1 FROM economy_ledger WHERE kind='draw_free' AND points=0`)).rows).toHaveLength(1);
    expect((await eco.drawInfo(key)).freeAvailable).toBe(false);
    await expect(eco.draw(key, 1, true)).rejects.toMatchObject({ code: 409 });
  });
  it('is available again the next Bangkok day', async () => {
    const { eco, key, db } = await setup();
    await eco.draw(key, 1, true);
    await db.exec(`UPDATE players SET free_draw_day=((now() AT TIME ZONE 'Asia/Bangkok')::date - 1)`);
    expect((await eco.drawInfo(key)).freeAvailable).toBe(true);
    await expect(eco.draw(key, 1, true)).resolves.toMatchObject({ spent: 0 });
  });
  it('free is single only; paid draws are unchanged and do not use the free slot', async () => {
    const { eco, key } = await setup();
    await expect(eco.draw(key, 10, true)).rejects.toMatchObject({ code: 400 });
    const r = await eco.draw(key, 1); expect(r.spent).toBe(100);
    expect((await eco.drawInfo(key)).freeAvailable).toBe(true);
  });
});
