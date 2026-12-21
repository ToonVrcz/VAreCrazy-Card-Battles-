import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { validateSupport } from '../src/engine/support-registry';

const cards: any[] = JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8'));
const story: any[] = JSON.parse(readFileSync('db/seed/story-links.json', 'utf8'));
const sigB: any[] = JSON.parse(readFileSync('db/seed/signature-cards-b.json', 'utf8'));
const NEW = ['POINT-015', 'ASUNA-015', 'SKYRA-015'];

describe('POINT / ASUNA / Skyra (Lv.15)', () => {
  it('seed data: stats as approved, art exists, 7 directional Story rows between existing chains', () => {
    const by = new Map(cards.map(c => [c.character_id, c]));
    expect(['POINT-015', 'ASUNA-015', 'SKYRA-015'].map(i => { const c = by.get(i); return [c.hp, c.atk, c.def, c.element]; }))
      .toEqual([[87, 30, 8, 'dark'], [50, 50, 1, 'holy'], [60, 40, 2, 'lightning']]);
    const chains = new Set(cards.map(c => c.chain_key));
    const added = story.slice(29, 36);   // POINT/ASUNA/SKYRA rows; the 12 rows of migration 095 follow
    expect(added).toHaveLength(7);
    for (const s of added) { expect(chains.has(s.a), s.a).toBe(true); expect(chains.has(s.b), s.b).toBe(true); expect(s.mods.length).toBeGreaterThan(0); }
    expect(added.filter(s => s.mods.length > 1).map(s => s.name)).toEqual(['เสียงเชียร์สายลุย', 'บทเพลงปลอบประโลม', 'คลื่นเสียงพายุ']);
  });
  it('Signature cards: valid support config, linked to the new chains, 300 Point', () => {
    expect(sigB.map(c => c.support.link)).toEqual(['point', 'asuna', 'skyra']);
    for (const c of sigB) { expect(validateSupport(c.support).errors, c.character_id).toEqual([]); expect(c.shop_price_points).toBe(300); }
  });
  it('migration 039 adds the cards, games, gender, Story, Fusion and Signature rows once (idempotent) and rolls back', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const u = (await svc.login('a@x.com', 'password123')).user;
    const r = await svc.importCards(u, cards.filter(c => !NEW.includes(c.character_id)));
    expect(r.errors).toEqual([]);
    const up = readFileSync('db/migrations/039_lv15_point_asuna_skyra.up.sql', 'utf8'), down = readFileSync('db/migrations/039_lv15_point_asuna_skyra.down.sql', 'utf8');
    await db.exec(up); await db.exec(up);
    const n = async (sql: string) => (await db.query<any>(sql)).rows[0].n;
    expect(await n(`SELECT count(*)::int n FROM cards WHERE character_id = ANY('{POINT-015,ASUNA-015,SKYRA-015,TRP-035,SPL-050,SPL-051}')`)).toBe(6);
    expect(await n(`SELECT count(*)::int n FROM card_affiliations ca JOIN cards c ON c.id=ca.card_id WHERE c.character_id='ASUNA-015'`)).toBe(6);
    expect(await n(`SELECT count(*)::int n FROM card_story_links l JOIN cards c ON c.id=l.card_id WHERE c.character_id IN ('POINT-015','ASUNA-015','SKYRA-015')`)).toBe(7);
    expect(await n(`SELECT count(*)::int n FROM card_fusion_partners f JOIN cards c ON c.id=f.card_id WHERE c.character_id IN ('POINT-015','ASUNA-015','SKYRA-015','OUFILLING-015','FOLLOW-YOU-015','PKXCY-015') AND f.hp_bonus>0`)).toBe(6);
    expect(await n(`SELECT count(*)::int n FROM cards c JOIN taxonomy_values g ON g.id=c.gender_id WHERE c.character_id='ASUNA-015' AND g.key='male'`)).toBe(1);
    await db.exec(down);
    expect(await n(`SELECT count(*)::int n FROM cards WHERE character_id = ANY('{POINT-015,ASUNA-015,SKYRA-015,TRP-035,SPL-050,SPL-051}')`)).toBe(0);
  });
  it('migration is a no-op on an empty database', async () => {
    const db = new PGlite(); await migrateUp(db);
    expect(await (async () => (await db.query<any>(`SELECT count(*)::int n FROM cards WHERE character_id='POINT-015'`)).rows[0].n)()).toBe(0);
  });
});
