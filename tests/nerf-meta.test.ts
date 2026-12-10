import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

const UP = readFileSync('db/migrations/070_nerf_meta.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/070_nerf_meta.down.sql', 'utf8');
const q = async (db: PGlite, s: string) => (await db.query(s)).rows as any[];
const DEFS: [string, number, number][] = [['POINT-015', 11, 8], ['GOD-WA-015', 11, 9], ['LALAPING-015', 17, 15], ['DNMAN-015', 3, 1], ['PIKACHU-015', 2, 1]];
const OLD = 'ATK +10, DEF +5; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −10, DEF −5';

describe('migration 070 meta nerf (HP/ATK untouched)', () => {
  it('lowers DEF only, halves the dark board bonus, adds the swap condition; idempotent and reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    for (const [id, d] of DEFS) await db.exec(`INSERT INTO cards(character_id,name,card_type,level,hp,atk,def,status) VALUES ('${id}','x','character',15,90,30,${d},'draft')`);
    for (const id of ['SPL-043', 'TRP-032']) await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,support,status) VALUES ('${id}','x','${id[0] === 'S' ? 'spell' : 'trap'}','board ${OLD}','{"kind":"spell","link":"","ops":[{"op":"board_element","element":"dark","amount":10,"def":5}]}','draft')`);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status) VALUES ('SPL-007','x','spell','สลับ','draft')`);
    const stats = await q(db, `SELECT character_id,hp,atk FROM cards WHERE card_type='character' ORDER BY 1`);
    await db.exec(UP); await db.exec(UP);
    for (const [id, , nw] of DEFS) expect((await q(db, `SELECT def FROM cards WHERE character_id='${id}'`))[0].def).toBe(nw);
    expect(await q(db, `SELECT character_id,hp,atk FROM cards WHERE card_type='character' ORDER BY 1`)).toEqual(stats);
    for (const r of await q(db, `SELECT support,rules_text FROM cards WHERE character_id IN ('SPL-043','TRP-032')`)) { expect(r.support.ops[0]).toMatchObject({ amount: 5, def: 3 }); expect(r.rules_text).toContain('ATK +5, DEF +3'); expect(r.rules_text).toContain('ATK −5, DEF −3'); }
    const sw = (await q(db, `SELECT rules_text FROM cards WHERE character_id='SPL-007'`))[0].rules_text as string; expect(sw.split('เลเวลไม่สูงกว่า').length).toBe(2);
    await db.exec(DOWN);
    for (const [id, o] of DEFS.map(d => [d[0], d[1]] as const)) expect((await q(db, `SELECT def FROM cards WHERE character_id='${id}'`))[0].def).toBe(o);
    expect((await q(db, `SELECT support,rules_text FROM cards WHERE character_id='SPL-043'`))[0].support.ops[0]).toMatchObject({ amount: 10, def: 5 });
    expect((await q(db, `SELECT rules_text FROM cards WHERE character_id='SPL-007'`))[0].rules_text).toBe('สลับ');
  });
});
