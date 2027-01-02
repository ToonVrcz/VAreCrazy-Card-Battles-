import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';

const sql = (n: string) => readFileSync(`db/migrations/116_unique_support.${n}.sql`, 'utf8');
const ids = [...sql('up').matchAll(/WHERE character_id='([^']+)';/g)].map(m => m[1]);
const all = readdirSync('db/seed').filter(f => f.endsWith('.json')).flatMap(f => { const j = JSON.parse(readFileSync('db/seed/' + f, 'utf8')); return Array.isArray(j) ? j.filter((c: any) => c.character_id) : []; });
const seed = all.filter((c: any) => ids.includes(c.character_id));

describe('migration 116 unique spell/trap abilities', () => {
  it('turns the stored cards into exactly what the client seed says, and the down migration restores them', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db as any);
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const user = (await svc.login('a@x.com', 'password123')).user;
    await svc.importCards(user, all.filter((c: any) => c.card_type === 'character'));
    await svc.importCards(user, seed);
    await db.exec(`UPDATE cards SET support = jsonb_set(support, '{ops}', '[{"op":"draw","amount":9}]'), rules_text = CASE WHEN rules_text LIKE 'ใช้ในเฟสหลัก%' THEN E'ใช้ในเฟสหลัก\\n' ELSE '' END || 'ก่อนแก้'`);
    const read = async () => (await db.query<any>(`SELECT character_id, support, rules_text FROM cards WHERE character_id = ANY($1) ORDER BY character_id`, [ids])).rows;
    const before = await read();
    await db.exec('DROP TABLE IF EXISTS cards_backup116'); await db.exec(sql('up'));
    const after = await read();
    expect(ids.length).toBe(35);
    expect(after.length).toBe(35);
    for (const r of after) {
      const want = seed.find((c: any) => c.character_id === r.character_id);
      expect(r.support, r.character_id).toEqual(want.support);
      expect(r.rules_text, r.character_id).toBe(want.rules_text);
    }
    await db.exec(sql('down'));
    expect(await read()).toEqual(before);
  }, 60000);
});
