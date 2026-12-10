import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

const UP = readFileSync('db/migrations/068_rename_cards_synergy.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/068_rename_cards_synergy.down.sql', 'utf8');
const SYN: [string, string, string][] = [['among-us', 'Among Us', 'Detective'], ['goose-goose-duck', 'Goose Goose Duck', 'Psychology'], ['rov', 'R.O.V', 'MMORPG'], ['warz', 'WarZ', 'Survivor'], ['ragnarok', 'Ragnarok', 'RPG'], ['roblox', 'Roblox', 'Adventure'], ['fivem', 'FiveM', 'Apocalypse']];
const q = async (db: PGlite, s: string, p: any[] = []) => (await db.query(s, p)).rows as any[];

describe('migration 068 rename cards + game synergy', () => {
  it('renames names only; ids, keys, stats and synergy membership are untouched', async () => {
    const db = new PGlite(); await migrateUp(db);
    for (const [id, nm] of [['PIKACHU-015', 'Mage'], ['LEON-S-KENNEDY-015', 'Necromancer'], ['1GOKU-015', 'Fighter'], ['1GOKU-040', 'Warlord']])
      await db.exec(`INSERT INTO cards(character_id,name,card_type,level,hp,atk,status) VALUES ('${id}','${nm}','character',${id.endsWith('040') ? 40 : 15},100,10,'draft')`);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status) VALUES ('SPL-011','x','spell','ต้องมี 1GOKU Lv.15 ในสนาม: 1GOKU ATK ขึ้นเป็นอย่างน้อย 32','draft'),('SPL-026','y','spell','ต้องมี PIKACHU Lv.15: PIKACHU DEF 14','draft'),('TRP-016','z','trap','LEON-S-KENNEDY DEF 18 และ LEON-S-KENNEDY ATK 30','draft')`);
    for (const [k, , ] of SYN) await db.exec(`INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('affiliation','${k}','${SYN.find(s => s[0] === k)![1]}') ON CONFLICT (taxonomy_key,key) DO UPDATE SET name=EXCLUDED.name`);
    const before = await q(db, `SELECT id,key FROM taxonomy_values WHERE taxonomy_key='affiliation' ORDER BY key`);
    const cardsBefore = await q(db, `SELECT id,character_id,hp,atk,level FROM cards ORDER BY character_id`);
    await db.exec(UP); await db.exec(UP);
    const n = (await q(db, `SELECT character_id,name FROM cards WHERE character_id IN ('PIKACHU-015','LEON-S-KENNEDY-015','1GOKU-015','1GOKU-040') ORDER BY 1`));
    expect(n).toEqual([{ character_id: '1GOKU-015', name: 'GUIDETEN' }, { character_id: '1GOKU-040', name: 'GUIDETEN' }, { character_id: 'LEON-S-KENNEDY-015', name: 'FEAW THE NECRO' }, { character_id: 'PIKACHU-015', name: 'RAT THUNDER' }]);
    for (const [k, , nw] of SYN) expect((await q(db, `SELECT name FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key=$1`, [k]))[0].name).toBe(nw);
    expect(await q(db, `SELECT id,key FROM taxonomy_values WHERE taxonomy_key='affiliation' ORDER BY key`)).toEqual(before);
    expect(await q(db, `SELECT id,character_id,hp,atk,level FROM cards ORDER BY character_id`)).toEqual(cardsBefore);
    const t = Object.fromEntries((await q(db, `SELECT character_id,rules_text t FROM cards WHERE character_id IN ('SPL-011','SPL-026','TRP-016')`)).map(r => [r.character_id, r.t]));
    expect(t['SPL-011']).toBe('ต้องมี GUIDETEN Lv.15 ในสนาม: GUIDETEN ATK ขึ้นเป็นอย่างน้อย 32');
    expect(t['SPL-026']).toContain('RAT THUNDER DEF 14'); expect(t['TRP-016']).toBe('FEAW THE NECRO DEF 18 และ FEAW THE NECRO ATK 30');
  });
  it('a name edited in the CMS is not overwritten; down restores', async () => {
    const db = new PGlite(); await migrateUp(db);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,level,hp,atk,status) VALUES ('PIKACHU-015','ชื่อใหม่ในระบบ','character',15,100,10,'draft')`);
    await db.exec(`INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('affiliation','rov','R.O.V') ON CONFLICT (taxonomy_key,key) DO UPDATE SET name='R.O.V'`);
    await db.exec(UP); expect((await q(db, `SELECT name FROM cards WHERE character_id='PIKACHU-015'`))[0].name).toBe('ชื่อใหม่ในระบบ');
    await db.exec(DOWN); expect((await q(db, `SELECT name FROM taxonomy_values WHERE key='rov' AND taxonomy_key='affiliation'`))[0].name).toBe('R.O.V');
  });
});
