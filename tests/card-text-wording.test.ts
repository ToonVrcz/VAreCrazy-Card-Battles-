import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

// Migration 067 = wording only. Old texts are the production values read on 2026-12-10 (docs/card-text/changes-2026-12-10.json).
const C = JSON.parse(readFileSync('docs/card-text/changes-2026-12-10.json', 'utf8')) as { characterEffects: any[]; rules: any[]; effects: any[] };
const UP = readFileSync('db/migrations/067_card_text_wording.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/067_card_text_wording.down.sql', 'utf8');
const ints = (s: string) => (s.match(/\d+/g) ?? []).sort().join(',');
const q = (s: string) => s.replace(/'/g, "''");
const seed = async (db: PGlite) => {
  const ids = new Set<string>([...C.characterEffects.map(x => x.id), ...C.rules.map(x => x.id), ...C.effects.map(x => x.id)]);
  for (const id of ids) {
    const r = C.rules.find(x => x.id === id), type = id.startsWith('SPL') ? 'spell' : id.startsWith('TRP') ? 'trap' : id.startsWith('EVO') ? 'evolution' : id.startsWith('FUS') ? 'fusion' : 'character';
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status,level,hp,atk) VALUES ('${q(id)}','n-${q(id)}','${type}',${r ? `'${q(r.old)}'` : 'NULL'},'draft',${type==='character'?'15,100,10':'NULL,NULL,NULL'}) ON CONFLICT (character_id) DO UPDATE SET rules_text=EXCLUDED.rules_text`);
  }
  for (const e of C.characterEffects) await db.exec(`INSERT INTO card_effects(card_id,sort_order,trigger,target_text,action_text,duration,use_limit,description) SELECT id,${e.sortOrder},'on_attack','TGT','ACT','instant','none','${q(e.old)}' FROM cards WHERE character_id='${q(e.id)}'`);
  for (const e of C.effects) await db.exec(`INSERT INTO card_effects(card_id,sort_order,trigger,target_text,action_text,duration,use_limit,description) SELECT id,0,'on_cast','TGT','ACT','instant','none','${q(e.old)}' FROM cards WHERE character_id='${q(e.id)}'`);
};
const desc = async (db: PGlite, id: string, so = 0) => ((await db.query(`SELECT e.description d FROM card_effects e JOIN cards c ON c.id=e.card_id WHERE c.character_id=$1 AND e.sort_order=$2`, [id, so])).rows[0] as any)?.d;

describe('migration 067 card text wording', () => {
  it('no number changes anywhere in the explicit rewrites', () => {
    for (const x of [...C.characterEffects, ...C.rules.filter(r => r.new), ...C.effects.filter(r => r.new)]) expect(ints(x.new), x.id).toBe(ints(x.old));
  });
  it('rewrites display text, leaves unconfirmed rows and engine-parsed columns alone, and is idempotent', async () => {
    const db = new PGlite(); await migrateUp(db); await seed(db);
    await db.exec(UP); await db.exec(UP);
    for (const e of C.characterEffects) expect(await desc(db, e.id, e.sortOrder), e.id + e.sortOrder).toBe(e.new);
    for (const r of C.rules.filter(r => r.new)) expect(((await db.query(`SELECT rules_text t FROM cards WHERE character_id=$1`, [r.id])).rows[0] as any).t, r.id).toBe(r.new);
    for (const r of C.effects.filter(r => r.new)) expect(await desc(db, r.id), r.id).toBe(r.new);
    // NEEDS OWNER CONFIRMATION rows keep the old description
    for (const id of ['SPL-007', 'SPL-008', 'FUS-001']) expect(await desc(db, id), id).toBe(C.effects.find(x => x.id === id).old);
    expect(((await db.query(`SELECT rules_text t FROM cards WHERE character_id='FUS-001'`)).rows[0] as any).t).toBe(C.rules.find(x => x.id === 'FUS-001').old);
    // engine-parsed columns untouched
    const bad = (await db.query(`SELECT count(*)::int n FROM card_effects WHERE target_text<>'TGT' OR action_text<>'ACT' OR trigger NOT IN ('on_attack','on_cast')`)).rows[0] as any; expect(bad.n).toBe(0);
  });
  it('a text edited in the CMS since 2026-12-10 is not overwritten (guarded by the old text)', async () => {
    const db = new PGlite(); await migrateUp(db); await seed(db);
    await db.exec(`UPDATE card_effects SET description='แก้ในระบบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='BABY-015')`);
    await db.exec(UP); expect(await desc(db, 'BABY-015')).toBe('แก้ในระบบ');
  });
  it('mass pass unifies vocabulary on other cards (Signature / draw / board)', async () => {
    const db = new PGlite(); await migrateUp(db);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status) VALUES ('SPL-X1','x','spell','เลือกตัวละครศัตรู 1 ตัว: ฟื้น HP 15 ตัวละครฝั่งเราลงสุสาน และกับดักถูกใช้แล้วลงสุสาน คู่ต่อสู้ ส่งลงสุสาน','draft')`);
    await db.exec(UP);
    expect(((await db.query(`SELECT rules_text t FROM cards WHERE character_id='SPL-X1'`)).rows[0] as any).t).toBe('เลือกตัวละครฝ่ายตรงข้าม 1 ตัว: ฟื้นฟู HP 15 ตัวละครฝ่ายเราถูกส่งลงสุสาน และกับดักถูกใช้แล้วส่งลงสุสาน ฝ่ายตรงข้าม ส่งลงสุสาน');
  });
  it('down restores the explicit rows', async () => {
    const db = new PGlite(); await migrateUp(db); await seed(db); await db.exec(UP); await db.exec(DOWN);
    for (const e of C.characterEffects) expect(await desc(db, e.id, e.sortOrder), e.id).toBe(e.old);
  });
});
