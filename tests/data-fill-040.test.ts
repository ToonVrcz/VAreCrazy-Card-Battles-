import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';

const cards: any[] = JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8'));
const up = readFileSync('db/migrations/040_data_fill_gender_fusion_affiliation.up.sql', 'utf8');
const down = readFileSync('db/migrations/040_data_fill_gender_fusion_affiliation.down.sql', 'utf8');

describe('migration 040 data fill', () => {
  it('sets gender for Lv.40/70, Fusion both ways and the LEON game; idempotent; rolls back', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const u = (await svc.login('a@x.com', 'password123')).user;
    expect((await svc.importCards(u, cards)).errors).toEqual([]);
    await db.exec(up); await db.exec(up);
    const n = async (sql: string) => (await db.query<any>(sql)).rows[0].n;
    const g = async (id: string) => (await db.query<any>(`SELECT t.key k FROM cards c JOIN taxonomy_values t ON t.id=c.gender_id WHERE c.character_id='${id}'`)).rows[0]?.k;
    expect([await g('LALAPING-040'), await g('LALAPING-070'), await g('SATOSHI-040'), await g('SATOSHI-070'), await g('TEE-040'), await g('NORMAN-040'), await g('FOLLOW-YOU-040'), await g('FOLLOW-YOU-070')])
      .toEqual(['female', 'female', 'other', 'other', 'male', 'male', 'male', 'male']);
    expect(await n(`SELECT count(*)::int n FROM card_fusion_partners f JOIN cards c ON c.id=f.card_id WHERE c.character_id IN ('BAMMIE-015','JAOJAY-015','BOBO-015','FOLLOW-YOU-015') AND f.hp_bonus=20 AND f.atk_bonus=5`)).toBe(4);
    expect(await n(`SELECT count(*)::int n FROM card_affiliations a JOIN cards c ON c.id=a.card_id JOIN taxonomy_values v ON v.id=a.value_id WHERE c.character_id='LEON-S-KENNEDY-015' AND v.key='among-us'`)).toBe(1);
    await db.exec(down);
    expect(await g('LALAPING-070')).toBeUndefined();
    expect(await n(`SELECT count(*)::int n FROM card_fusion_partners f JOIN cards c ON c.id=f.card_id WHERE c.character_id IN ('BAMMIE-015','BOBO-015')`)).toBe(0);
  });
  it('no-op on an empty database', async () => {
    const db = new PGlite(); await migrateUp(db); await db.exec(up);
    expect((await db.query<any>(`SELECT count(*)::int n FROM card_fusion_partners`)).rows[0].n).toBe(0);
  });
});
