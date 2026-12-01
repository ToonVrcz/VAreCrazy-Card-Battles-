import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { randomUUID } from 'node:crypto';
import { migrateUp, migrateDown } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, levelOf } from '../src/server/economy';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const eco = new Economy(new CardService(db, '/tmp/vcz-test-storage'));
  const p = await eco.createProfile('A'), q = await eco.createProfile('B');
  const id = (await db.query<any>(`SELECT id FROM players WHERE name='A'`)).rows[0].id, oid = (await db.query<any>(`SELECT id FROM players WHERE name='B'`)).rows[0].id;
  const match = async (win: boolean) => {
    const m = randomUUID();
    await db.query(`INSERT INTO pvp_matches(id,room_code,player0_id,player1_id,seat0_profile,seat1_profile,winner_seat,end_reason,turns) VALUES ($1,'ABCDE',$2,$3,true,true,$4,'normal',10)`, [m, id, oid, win ? 0 : 1]);
    await db.query(`INSERT INTO pvp_match_players(match_id,seat,player_id,has_profile,is_winner,reward_points) VALUES ($1,0,$2,true,$3,200),($1,1,$4,true,$5,200)`, [m, id, win, oid, !win]);
  };
  return { db, eco, key: p.key, match };
}
describe('level + daily missions', () => {
  it('levelOf', () => { expect(levelOf(0)).toMatchObject({ level: 1, expInto: 0, expNeed: 50 }); expect(levelOf(50).level).toBe(2); expect(levelOf(200).level).toBe(3); });
  it('unrewarded matches (instant resign) do not count', async () => {
    const { eco, key, db } = await world();
    const m = randomUUID(), id = (await db.query<any>(`SELECT id FROM players WHERE name='A'`)).rows[0].id;
    await db.query(`INSERT INTO pvp_matches(id,room_code,player0_id,seat0_profile,seat1_profile,winner_seat,end_reason,turns) VALUES ($1,'ABCDE',$2,true,false,0,'surrender',1)`, [m, id]);
    await db.query(`INSERT INTO pvp_match_players(match_id,seat,player_id,has_profile,is_winner,reward_points) VALUES ($1,0,$2,true,true,0)`, [m, id]);
    expect((await eco.progress(key)).missions.every(x => !x.done)).toBe(true);
  });
  it('progress counts today, claim pays once', async () => {
    const { eco, key, match, db } = await world();
    expect((await eco.progress(key)).missions.every(m => !m.done)).toBe(true);
    await expect(eco.claimMission(key, 'play1')).rejects.toThrow(/ยังไม่สำเร็จ/);
    await match(true);
    const pr = await eco.progress(key); expect(pr.exp).toBe(50); expect(pr.missions.filter(m => m.done).map(m => m.id)).toEqual(['play1', 'win1']);
    const before = (await eco.me(key)).points;
    await eco.claimMission(key, 'win1'); expect((await eco.me(key)).points).toBe(before + 30);
    await expect(eco.claimMission(key, 'win1')).rejects.toThrow(/ไปแล้ว/);
    await expect(eco.claimMission(key, 'nope')).rejects.toThrow();
    expect((await eco.progress(key)).missions.find(m => m.id === 'win1')!.claimed).toBe(true);
    await match(false); await match(false);
    expect((await eco.progress(key)).missions.find(m => m.id === 'play3')!.done).toBe(true);
    await migrateDown(db);
  });
});
