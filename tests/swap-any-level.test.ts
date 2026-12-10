import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

const U70 = readFileSync('db/migrations/070_nerf_meta.up.sql', 'utf8'), UP = readFileSync('db/migrations/071_swap_any_level.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/071_swap_any_level.down.sql', 'utf8');
describe('migration 071 swap spell has no level condition', () => {
  it('removes the sentence 070 added; idempotent and reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status) VALUES ('SPL-007','x','spell','สลับ','draft')`);
    await db.exec(U70); expect(((await db.query<any>(`SELECT rules_text t FROM cards WHERE character_id='SPL-007'`)).rows[0].t as string)).toContain('เลเวลไม่สูงกว่า');
    await db.exec(UP); await db.exec(UP); expect((await db.query<any>(`SELECT rules_text t FROM cards WHERE character_id='SPL-007'`)).rows[0].t).toBe('สลับ');
    await db.exec(DOWN); expect(((await db.query<any>(`SELECT rules_text t FROM cards WHERE character_id='SPL-007'`)).rows[0].t as string)).toContain('เลเวลไม่สูงกว่า');
  });
});
