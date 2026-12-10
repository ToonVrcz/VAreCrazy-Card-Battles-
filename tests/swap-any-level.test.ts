import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

const U70 = readFileSync('db/migrations/070_nerf_meta.up.sql', 'utf8'), UP = readFileSync('db/migrations/071_swap_any_level.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/071_swap_any_level.down.sql', 'utf8');
describe('migration 071 swap spell has no level condition', () => {
  it('removes the sentence 070 added and restores the dark board +10/+5; idempotent and reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status) VALUES ('SPL-007','x','spell','สลับ','draft')`);
    for (const id of ['SPL-043', 'TRP-032']) await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,support,status) VALUES ('${id}','x','${id[0] === 'S' ? 'spell' : 'trap'}','b ATK +10, DEF +5; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −10, DEF −5','{"kind":"spell","link":"","ops":[{"op":"board_element","element":"dark","amount":10,"def":5}]}','draft')`);
    await db.exec(U70); expect(((await db.query<any>(`SELECT rules_text t FROM cards WHERE character_id='SPL-007'`)).rows[0].t as string)).toContain('เลเวลไม่สูงกว่า');
    const dark = async () => (await db.query<any>(`SELECT support->'ops'->0 op, rules_text t FROM cards WHERE character_id IN ('SPL-043','TRP-032')`)).rows;
    expect((await dark()).every(r => r.op.amount === 5 && r.op.def === 3)).toBe(true);
    await db.exec(UP); await db.exec(UP); expect((await dark()).every(r => r.op.amount === 10 && r.op.def === 5 && r.t.includes('ATK +10, DEF +5') && r.t.includes('ATK −10, DEF −5'))).toBe(true); expect((await db.query<any>(`SELECT rules_text t FROM cards WHERE character_id='SPL-007'`)).rows[0].t).toBe('สลับ');
    await db.exec(DOWN); expect(((await db.query<any>(`SELECT rules_text t FROM cards WHERE character_id='SPL-007'`)).rows[0].t as string)).toContain('เลเวลไม่สูงกว่า');
  });
});
