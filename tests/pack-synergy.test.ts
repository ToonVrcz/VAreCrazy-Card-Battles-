// Migration 111 (owner 2026-12-29): each pack is a second Synergy team of its characters, on top of the 7 adventure teams.
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { loadPlayConfig } from '../src/server/play-config';
import { createGame, act, refreshAuras } from '../src/engine/game';
const rd = (d: string) => readFileSync(`db/migrations/111_pack_synergy.${d}.sql`, 'utf8');
describe('migration 111 pack Synergy', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = new PGlite(); await migrateUp(db);
    const add = async (id: string, lv: number, pack: string | null, team?: string) => { const k = id.replace(/-\d+$/, '').toLowerCase();
      await db.query(`INSERT INTO evolution_chains(key,name) VALUES ($1,$1) ON CONFLICT DO NOTHING`, [k]);
      await db.query(`INSERT INTO cards(character_id,name,card_type,level,hp,atk,def,chain_id,pack) VALUES($1,$1,'character',$2,80,20,10,(SELECT id FROM evolution_chains WHERE key=$3),$4)`, [id, lv, k, pack]);
      if (team) await db.query(`INSERT INTO card_affiliations(card_id,value_id) SELECT c.id,v.id FROM cards c, taxonomy_values v WHERE c.character_id=$1 AND v.key=$2`, [id, team]); };
    for (const n of ['FOLLOW-YOU', 'COPTER', 'DISCIPLE', 'MOONFANG']) await add(n + '-015', 15, 'follow-you', 'team-wanderer');
    await add('FOLLOW-YOU-040', 40, null);
    for (const n of ['LALAPING', 'PILGRIM', 'LOST-SOUL', 'CHOIR-SISTER']) await add(n + '-015', 15, 'lalaping', 'team-north');
    await add('SATOSHI-015', 15, null, 'team-south-wind'); await add('BOBO-015', 15, null, 'team-sun');
    await db.exec(rd('up')); await db.exec(rd('up'));   // safe to run twice
  }, 90000);
  it('adds the pack team and keeps the adventure team; forms inherit; other cards untouched', async () => {
    const s = (await loadPlayConfig(db)).synergy, m = (id: string) => [...(s.members[id] ?? [])].sort();
    expect(m('COPTER-015')).toEqual(['pack-follow-you', 'team-wanderer']); expect(m('FOLLOW-YOU-040')).toEqual(['pack-follow-you', 'team-wanderer']);
    expect(m('PILGRIM-015')).toEqual(['pack-lalaping', 'team-north']); expect(m('SATOSHI-015')).toEqual(['pack-satoshi', 'team-south-wind']); expect(m('BOBO-015')).toEqual(['team-sun']);
    expect(s.names!['pack-follow-you']).toBe('ฝูงแห่งห้ามิติ'); expect(Object.keys(s.skills!)).toHaveLength(10);
    expect(s.skills!['pack-follow-you']).toEqual({ min: 4, kind: 'damage_lp', amount: 3 }); expect(s.skills!['pack-lalaping']).toEqual({ min: 4, kind: 'heal_lp', amount: 5 }); expect(s.skills!['pack-satoshi']).toEqual({ min: 4, kind: 'draw' });
  });
  it('amounts are the approved ones and never above the cap', async () => {
    const s = (await loadPlayConfig(db)).synergy, a = (g: string, st: string) => [2, 4, 7].map(n => s.groups[g].find(t => t.min === n && t.stat === st)!.amount);
    expect(a('pack-follow-you', 'hp')).toEqual([3, 6, 11]); expect(a('pack-follow-you', 'atk')).toEqual([1, 2, 4]);
    expect(a('pack-lalaping', 'hp')).toEqual([4, 8, 14]); expect(a('pack-lalaping', 'atk')).toEqual([2, 4, 5]);
    expect(a('pack-satoshi', 'hp')).toEqual([3, 6, 11]);
    for (const g of ['pack-follow-you', 'pack-lalaping', 'pack-satoshi']) for (const t of s.groups[g]) expect(t.amount).toBeLessThanOrEqual((s.cap as any)[t.stat]);
  });
  it('in a game both teams add up, limited by the per-unit cap', async () => {
    const cfg = await loadPlayConfig(db), C = (id: string): any => ({ id, name: id, type: 'character', level: 15, chain: id, hp: 80, atk: 20, def: 10, element: 'neutral', effects: [] });
    const g: any = createGame([Array.from({ length: 40 }, () => C('BOBO-015')), Array.from({ length: 40 }, () => C('BOBO-015'))], 1, 0, { cfg } as any);
    const U = (id: string, uid: number): any => ({ uid, card: C(id), hp: 80, maxHp: 80, attacked: false, summonedTurn: 0 });
    const run = (ids: string[]) => { g.players[0].field = [0, 1, 2, 3, 4, 5, 6].map(i => ids[i] ? U(ids[i], 900 + i) : null); refreshAuras(g); return g.players[0].field[0]; };
    let u = run(['COPTER-015', 'DISCIPLE-015']); expect([u.synAtk, u.synHp]).toEqual([2, 6]);   // wanderer 1/3 + pack 1/3
    u = run(['LALAPING-015', 'PILGRIM-015', 'LOST-SOUL-015', 'CHOIR-SISTER-015']); expect([u.synAtk, u.synHp]).toEqual([5, 14]);   // north 4/6 + pack 4/8 -> cap
    u = run(['SATOSHI-015']); expect(u.synAtk ?? 0).toBe(0); void act;
  });
  it('down removes only the pack teams', async () => {
    await db.exec(rd('down')); const s = (await loadPlayConfig(db)).synergy;
    expect(s.members['COPTER-015']).toEqual(['team-wanderer']); expect(Object.keys(s.groups).some(k => k.startsWith('pack-'))).toBe(false); expect(Object.keys(s.skills!)).toHaveLength(7);
  });
});
