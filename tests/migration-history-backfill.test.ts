import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

/** DB-01: production's schema_migrations only lists 001-008; the backfill records everything up to 107 so it can be checked. */
const sql = () => readFileSync('db/ops/backfill_schema_migrations.sql', 'utf8');
const ups = readdirSync('db/migrations').filter(f => f.endsWith('.up.sql') && +f.slice(0, 3) <= 107).sort();

describe('schema_migrations backfill', () => {
  it('leaves exactly one row per repo migration, and can be run twice', async () => {
    const db = new PGlite();
    await db.exec('CREATE TABLE schema_migrations(name text PRIMARY KEY, at timestamptz DEFAULT now())');
    for (const f of ups.slice(0, 8)) await db.query('INSERT INTO schema_migrations(name) VALUES($1)', [f]);   // what production holds today
    await db.exec(sql()); await db.exec(sql());
    const r = await db.query<{ name: string }>('SELECT name FROM schema_migrations ORDER BY name');
    expect(r.rows.map(x => x.name)).toEqual(ups);
  });
  it('only inserts into schema_migrations', () => {
    const code = sql().replace(/--.*$/gm, '');
    expect(code.split(';').map(s => s.trim()).filter(Boolean).every(s => /^INSERT INTO public\.schema_migrations/i.test(s))).toBe(true);
  });
});
