// Migration 051 (NOT applied to production): LALAPING-015 / SMILE-015 lose the turn-end heal; nothing else changes.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
const UP = readFileSync('db/migrations/051_lv15_no_turn_end_heal.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/051_lv15_no_turn_end_heal.down.sql', 'utf8');
describe('migration 051 no Lv15 turn-end heal', () => {
  let db: PGlite;
  const heals = async (id: string) => ((await db.query(`SELECT e.action_text, e.use_limit FROM card_effects e JOIN cards c ON c.id=e.card_id WHERE c.character_id=$1 AND e.trigger='turn_end'`, [id])).rows as any[]);
  beforeAll(async () => {
    db = new PGlite(); await migrateUp(db);
    const add = async (id: string, level: number, action: string, lim: string) => {
      await db.query(`INSERT INTO cards(character_id,name,card_type,level,hp,atk,def) VALUES($1,$1,'character',$2,80,20,1) ON CONFLICT (character_id) DO NOTHING`, [id, level]);
      await db.query(`INSERT INTO card_effects(card_id,sort_order,trigger,target_text,action_text,duration,use_limit,description) SELECT id,0,'turn_end','ตัวละครฝ่ายเรา 1 ใบ',$2,'instant',$3,'x' FROM cards WHERE character_id=$1`, [id, action, lim]);
    };
    await add('LALAPING-015', 15, 'ฟื้น HP 10', 'once_per_turn'); await add('SMILE-015', 15, 'ฟื้น HP 10', 'once_per_turn'); await add('SATOSHI-015', 15, 'ฟื้น HP 10', 'once_per_turn');
  }, 60000);
  it('removes the heal from the two cards only', async () => {
    await db.exec(UP);
    expect(await heals('LALAPING-015')).toEqual([]); expect(await heals('SMILE-015')).toEqual([]);
    expect((await heals('SATOSHI-015')).length).toBe(1);
  });
  it('down restores them', async () => { await db.exec(DOWN); expect((await heals('SMILE-015')).length).toBe(1); expect((await heals('LALAPING-015')).length).toBe(1); expect((await heals('SATOSHI-015')).length).toBe(1); });
});
