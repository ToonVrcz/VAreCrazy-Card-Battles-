// Migration 092 (Synergy teams, owner 2026-12-18): 7 adventure teams replace the old game groups; buffs per 2..7 units, one skill per team; down restores.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { loadPlayConfig } from '../src/server/play-config';
const UP = readFileSync('db/migrations/092_synergy_teams.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/092_synergy_teams.down.sql', 'utf8');
describe('migration 092 Synergy teams', () => {
  let db: PGlite;
  const rows = async (team: string, stat: string) => (await db.query<any>(`SELECT s.min_members n, s.amount FROM affiliation_synergies s JOIN taxonomy_values v ON v.id=s.affiliation_id WHERE v.key=$1 AND s.stat=$2 ORDER BY s.min_members`, [team, stat])).rows.map(r => [r.n, r.amount]);
  const aff = async (cid: string) => (await db.query<any>(`SELECT v.key FROM card_affiliations ca JOIN cards c ON c.id=ca.card_id JOIN taxonomy_values v ON v.id=ca.value_id WHERE c.character_id=$1 ORDER BY v.key`, [cid])).rows.map(r => r.key);
  beforeAll(async () => {
    db = new PGlite(); await migrateUp(db);
    await db.exec(DOWN);   // the full migrate already ran 092 on an empty card table: undo it, add cards, then apply it for real
    await db.query(`INSERT INTO evolution_chains(key,name) VALUES ('cutie','CUTIE'),('bam','BAM') ON CONFLICT DO NOTHING`);
    const ch = async (k: string) => (await db.query<any>(`SELECT id FROM evolution_chains WHERE key=$1`, [k])).rows[0].id;
    for (const [id, lv, c] of [['CUTIE-015', 15, 'cutie'], ['CUTIE-040', 40, 'cutie'], ['BAM-015', 15, 'bam']] as const)
      await db.query(`INSERT INTO cards(character_id,name,card_type,level,hp,atk,def,chain_id) VALUES($1,$1,'character',$2,50,10,1,$3)`, [id, lv, await ch(c)]);
    await db.query(`INSERT INTO card_affiliations(card_id,value_id) SELECT c.id,v.id FROM cards c, taxonomy_values v WHERE c.character_id='CUTIE-040' AND v.taxonomy_key='affiliation' AND v.key='among-us'`);   // old own row: removed by 092
    await db.exec(UP);
  }, 60000);
  it('creates 7 teams and puts each Lv.15 character into exactly one', async () => {
    const t = (await db.query<any>(`SELECT key FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key LIKE 'team-%' ORDER BY key`)).rows.map(r => r.key);
    expect(t).toEqual(['team-iron-guild', 'team-lightning', 'team-moon', 'team-north', 'team-south-wind', 'team-sun', 'team-wanderer']);
    expect(await aff('CUTIE-015')).toEqual(['team-lightning']); expect(await aff('BAM-015')).toEqual(['team-sun']);
    expect(await aff('CUTIE-040')).toEqual([]);   // old own rows are gone; the form inherits through playConfig
  });
  it('buffs scale with the number of units (x1, 1.5, 2, 2.5, 3, 3.5, rounded half up)', async () => {
    expect(await rows('team-wanderer', 'atk')).toEqual([[2, 1], [3, 2], [4, 2], [5, 3], [6, 3], [7, 4]]);
    expect(await rows('team-wanderer', 'hp')).toEqual([[2, 3], [3, 5], [4, 6], [5, 8], [6, 9], [7, 11]]);
    expect(await rows('team-south-wind', 'def')).toEqual([[2, 1], [3, 2], [4, 2], [5, 3], [6, 3], [7, 4]]);
    expect(await rows('among-us', 'hp')).toEqual([]);   // the old groups have no buff rows any more
  });
  it('playConfig carries cap, tiers, members (incl. the inheriting Lv40) and one skill per team', async () => {
    expect((await db.query<any>(`SELECT value FROM game_rules WHERE key='synergy_cap'`)).rows[0].value).toEqual({ hp: 14, def: 6, atk: 5 });
    const c = (await loadPlayConfig(db)).synergy;
    expect(c.cap).toEqual({ hp: 14, def: 6, atk: 5 });
    expect(c.members['CUTIE-015']).toEqual(['team-lightning']); expect(c.members['CUTIE-040']).toEqual(['team-lightning']);
    expect(c.skills!['team-north']).toEqual({ min: 5, kind: 'survive', once: true });
    expect(c.skills!['team-iron-guild']).toEqual({ min: 4, kind: 'cut', amount: 5 });
    expect(c.skills!['team-moon']).toEqual({ min: 4, kind: 'draw' });
    expect(Object.keys(c.skills!).length).toBe(7); expect(c.names!['team-lightning']).toBe('ทีมสายฟ้าผ่า');
  });
  it('down restores the old rows and removes the teams, skills table and backups', async () => {
    await db.exec(DOWN);
    expect((await db.query<any>(`SELECT count(*)::int n FROM taxonomy_values WHERE key LIKE 'team-%'`)).rows[0].n).toBe(0);
    expect(await aff('CUTIE-040')).toEqual(['among-us']); expect(await aff('CUTIE-015')).toEqual([]);
    expect((await db.query<any>(`SELECT value FROM game_rules WHERE key='synergy_cap'`)).rows[0].value).toEqual({ hp: 10, def: 4 });
    expect((await db.query<any>(`SELECT count(*)::int n FROM affiliation_synergies WHERE stat='hp'`)).rows[0].n).toBeGreaterThan(0);
    expect((await db.query<any>(`SELECT to_regclass('affiliation_skills') t`)).rows[0].t).toBeNull();
  });
});
