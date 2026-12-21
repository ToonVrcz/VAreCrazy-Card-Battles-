import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, PACKS_SRV } from '../src/server/economy';

const setup = async () => {
  const db = new PGlite(); await migrateUp(db);
  const eco = new Economy(new CardService(db, '/tmp/vcz-pack-test'));
  await db.exec(readFileSync('db/seed/draw-cards.sql', 'utf8'));
  await db.exec(`UPDATE cards SET pack='follow-you' WHERE in_draw AND card_type='spell'; UPDATE cards SET draw_tier='common' WHERE pack='follow-you'; UPDATE cards SET draw_tier='rare' WHERE character_id=(SELECT character_id FROM cards WHERE pack='follow-you' ORDER BY character_id LIMIT 1)`);
  const { key } = await eco.createProfile('tester');
  const id = (await db.query(`SELECT id FROM players LIMIT 1`)).rows[0].id;
  return { db, eco, key, id };
};

describe('Follow You pack (Coin)', () => {
  it('costs 100 Coin, gives 20 cards from the pack only, with one rare-or-better, and logs it', async () => {
    const { eco, key, id, db } = await setup();
    await eco.adminGrant(id, 0, 100, 'test');
    const r: any = await eco.draw(key, undefined, false, 'follow-you');
    expect(PACKS_SRV['follow-you']).toEqual({ coin: 100, count: 20, points: 200 });
    expect(r.cards).toHaveLength(20); expect(r.coinSpent).toBe(100); expect(r.vrcoin).toBe(0);
    const inPack = new Set((await db.query(`SELECT character_id FROM cards WHERE pack='follow-you'`)).rows.map((x: any) => x.character_id));
    for (const c of r.cards) expect(inPack.has(c.id)).toBe(true);
    expect(r.cards.some((c: any) => c.tier === 'rare')).toBe(true);
    expect((await eco.me(key)).vrcoin).toBe(0);
    expect((await db.query(`SELECT 1 FROM economy_ledger WHERE kind='pack' AND vrcoin=-100`)).rows).toHaveLength(1);
  });
  it('Point draw: 200 Point = 1 card from the pack only, no Coin used, logged', async () => {
    const { eco, key, id, db } = await setup();
    await eco.adminGrant(id, 1000, 0, 'test');
    const inPack = new Set((await db.query(`SELECT character_id FROM cards WHERE pack='follow-you'`)).rows.map((x: any) => x.character_id));
    const before = (await eco.me(key)).points;
    for (let i = 0; i < 5; i++) { const r: any = await eco.draw(key, 1, false, 'follow-you', 'point'); expect(r.cards).toHaveLength(1); expect(inPack.has(r.cards[0].id)).toBe(true); expect(r.spent).toBe(200); expect(r.coinSpent).toBe(0); expect(r.pack).toBe('follow-you'); }
    const me: any = await eco.me(key); expect(me.points).toBeLessThanOrEqual(before - 1000 + 5 * 150); expect(me.vrcoin).toBe(0);
    expect((await db.query(`SELECT 1 FROM economy_ledger WHERE kind='pack_card' AND points=-200`)).rows.length).toBe(5);
  });
  it('refuses without enough Coin and for an unknown pack; Point draw is untouched', async () => {
    const { eco, key, id } = await setup();
    await expect(eco.draw(key, undefined, false, 'follow-you')).rejects.toMatchObject({ code: 402 });
    await eco.adminGrant(id, 0, 100, 'test');
    await expect(eco.draw(key, undefined, false, 'nope')).rejects.toMatchObject({ code: 400 });
    expect((await eco.draw(key, 1)).spent).toBe(100);
  });
});
