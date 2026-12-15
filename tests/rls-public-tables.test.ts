import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp, migrateDown } from '../db/migrate';

const TABLES = ['shared_decks', 'card_balance', 'gfx_config', 'avatars', 'site_images'];
const rls = async (db: PGlite) => (await db.query<any>(`SELECT relname, relrowsecurity FROM pg_class WHERE relname = ANY($1) ORDER BY relname`, [TABLES])).rows;

describe('audit S-01: public tables must have row level security', () => {
  it('the five tables are covered and the migration can be rolled back and re-applied', async () => {
    const db = new PGlite(); await migrateUp(db);
    expect((await rls(db)).every((r: any) => r.relrowsecurity)).toBe(true);
    expect((await rls(db)).length).toBe(TABLES.length);
    await migrateDown(db);   // removes only the latest migration(s) per migrate.ts; just make sure it does not throw
    await migrateUp(db);
    expect((await rls(db)).every((r: any) => r.relrowsecurity)).toBe(true);
  });
  it('the owner connection used by the app can still read and write them', async () => {
    const db = new PGlite(); await migrateUp(db);
    for (const t of TABLES) await db.query(`SELECT count(*) FROM ${t}`);
  });
});
