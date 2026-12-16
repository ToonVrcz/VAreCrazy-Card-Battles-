import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Campaign } from '../src/server/campaign';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  const eco = new Economy(svc), p = await eco.createProfile(), id = await eco.resolveRequired(p.key);
  return { db, camp: new Campaign(svc), key: p.key, id };
}
const clear = (db: any, id: string, duel: string) => db.query(`INSERT INTO campaign_progress(player_id,story_id,duel_id) VALUES ($1,'follow-you',$2)`, [id, duel]);
const tables = async (db: any) => (await db.query(`SELECT to_regclass('public.campaign_progress') t`)).rows[0].t;

describe('campaign progress', () => {
  it('migration 076 up and down are reversible', async () => {
    const db = new PGlite(); await migrateUp(db); expect(await tables(db)).not.toBeNull();
    await db.exec(readFileSync('db/migrations/076_campaign_progress.down.sql', 'utf8')); expect(await tables(db)).toBeNull();
  }, 60000);
  it('a new player has nothing cleared and 0 of 5 items', async () => {
    const w = await world(), g = await w.camp.get(w.key, 'follow-you');
    expect(g.cleared).toEqual([]); expect(g.items).toEqual([]);
    expect((await w.camp.list(w.key)).stories[0]).toMatchObject({ id: 'follow-you', items: { have: 0, total: 5 } });
    expect(JSON.stringify(g.script)).not.toContain('"deck"');
  }, 60000);
  it('items are derived from cleared duels; the opening duel grants none', async () => {
    const w = await world(); await clear(w.db, w.id, 'opening-godwa'); await clear(w.db, w.id, 'pk'); await clear(w.db, w.id, 'bobo');
    expect((await w.camp.get(w.key, 'follow-you')).items).toEqual(['tumbler', 'cap']);
  }, 60000);
  it("daily used counts only today's Bangkok-day story ledger rows", async () => {
    const w = await world();
    await w.db.query(`INSERT INTO economy_ledger(player_id,kind,points) VALUES ($1,'story',40),($1,'match',50)`, [w.id]);
    await w.db.query(`INSERT INTO economy_ledger(player_id,kind,points,created_at) VALUES ($1,'story',100, now() - interval '30 hours')`, [w.id]);
    expect((await w.camp.get(w.key, 'follow-you')).daily).toMatchObject({ used: 40, cap: 200, perWin: 35, byLevel: { easy: 10, normal: 20, hard: 35 } });
  }, 60000);
  it('list/get without a profile key throw a 401 AppError', async () => {
    const w = await world();
    await expect(w.camp.list(undefined)).rejects.toMatchObject({ code: 401 }); await expect(w.camp.get(undefined, 'follow-you')).rejects.toMatchObject({ code: 401 });
  }, 60000);
  it('unknown story id throws 404', async () => { const w = await world(); await expect(w.camp.get(w.key, 'nope')).rejects.toMatchObject({ code: 404 }); }, 60000);
});
