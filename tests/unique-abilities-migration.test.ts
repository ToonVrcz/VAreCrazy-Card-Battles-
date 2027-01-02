import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';

const sql = (n: string) => readFileSync(`db/migrations/114_unique_abilities.${n}.sql`, 'utf8');
const seed = JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8')) as any[];
const COLS = ['trigger', 'target_text', 'action_text', 'condition_text', 'cost_text', 'duration', 'use_limit', 'description'];
const ids = [...sql('up').matchAll(/WHERE card_id=\(SELECT id FROM cards WHERE character_id='([^']+)'\)/g)].map(m => m[1]);

describe('migration 114 unique abilities', () => {
  it('turns the stored abilities into exactly what the client seed says, and the down migration restores them', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db as any);
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    await svc.importCards((await svc.login('a@x.com', 'password123')).user, seed);
    await db.exec(`UPDATE card_effects SET description='ก่อนแก้', action_text='ATK +10'`);
    const read = async () => (await db.query<any>(`SELECT c.character_id, ${COLS.map(c => `e."${c}"`).join(',')} FROM card_effects e JOIN cards c ON c.id=e.card_id WHERE c.character_id = ANY($1) ORDER BY c.character_id`, [ids])).rows;
    const before = await read();
    await db.exec('DROP TABLE IF EXISTS card_effects_backup114'); await db.exec(sql('up'));
    const after = await read();
    expect(ids.length).toBe(44);
    expect(after.length).toBe(44);
    for (const r of after) {
      const want = seed.find(c => c.character_id === r.character_id).effects[0];
      for (const c of COLS) expect(r[c] ?? null, `${r.character_id}.${c}`).toBe(want[c] ?? null);
    }
    await db.exec(sql('down'));
    expect(await read()).toEqual(before);
  }, 60000);
});
