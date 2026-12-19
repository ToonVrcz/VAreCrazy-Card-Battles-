import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, FIRST_WIN_POINTS, SEASON_TIERS, seasonTier } from '../src/server/economy';

const setup = async () => {
  const db = new PGlite(); await migrateUp(db);
  const eco = new Economy(new CardService(db, '/tmp/vcz-season-test'));
  const { key } = await eco.createProfile('tester'); const other = await eco.createProfile('rival');
  const id = (await db.query(`SELECT id FROM players WHERE name='tester'`)).rows[0] as any, oid = (await db.query(`SELECT id FROM players WHERE name='rival'`)).rows[0] as any;
  return { db, eco, key, pid: id.id as string, oid: oid.id as string };
};
/** Insert a rewarded PvP match for `pid` ended `monthsAgo` months ago (Bangkok month). */
const match = async (db: PGlite, pid: string, oid: string, win: boolean, monthsAgo: number, reward = 50) => {
  const m = randomUUID();
  await db.query(`INSERT INTO pvp_matches(id,room_code,player0_id,player1_id,seat0_profile,seat1_profile,winner_seat,end_reason,turns,ended_at) VALUES ($1,'ABCDE',$2,$3,true,true,$4,'normal',10,
    date_trunc('month', now() AT TIME ZONE 'Asia/Bangkok') AT TIME ZONE 'Asia/Bangkok' - ($5::int * interval '1 month') + interval '3 days')`, [m, pid, oid, win ? 0 : 1, monthsAgo]);
  await db.query(`INSERT INTO pvp_match_players(match_id,seat,player_id,has_profile,is_winner,reward_points) VALUES ($1,0,$2,true,$3,$6),($1,1,$4,true,$5,$6)`, [m, pid, win, oid, !win, reward]);
};

describe('first win reward', () => {
  it('pays once, writes a ledger row, then refuses', async () => {
    const { eco, key, db } = await setup();
    const before = (await eco.me(key)).points;
    expect(await eco.claimFirstWin(key)).toMatchObject({ ok: true, points: FIRST_WIN_POINTS });
    expect((await eco.me(key)).points).toBe(before + FIRST_WIN_POINTS);
    await expect(eco.claimFirstWin(key)).rejects.toMatchObject({ code: 409 });
    expect((await eco.me(key)).points).toBe(before + FIRST_WIN_POINTS);
    expect((await db.query(`SELECT points FROM economy_ledger WHERE kind='first_win'`)).rows).toEqual([{ points: FIRST_WIN_POINTS }]);
  });
  it('needs a profile', async () => { const { eco } = await setup(); await expect(eco.claimFirstWin(undefined)).rejects.toMatchObject({ code: 401 }); });
});

describe('monthly season', () => {
  it('tier table is ordered and seasonTier picks by wins', () => {
    expect(SEASON_TIERS.map(t => t.min)).toEqual([...SEASON_TIERS.map(t => t.min)].sort((a, b) => a - b));
    expect(seasonTier(0)).toMatchObject({ name: 'ทองแดง', next: 'เงิน', need: 3 });
    expect(seasonTier(8)).toMatchObject({ name: 'ทอง', need: 7 });
    expect(seasonTier(99)).toMatchObject({ name: 'เพชร', next: null, need: 0 });
  });
  it('counts only this month wins of rewarded matches; previous season starts empty', async () => {
    const { eco, key, db, pid, oid } = await setup();
    await match(db, pid, oid, true, 0); await match(db, pid, oid, true, 0); await match(db, pid, oid, false, 0); await match(db, pid, oid, true, 0, 0);   // last one paid nothing: not counted
    const s = await eco.season(key);
    const left = Date.parse(s.endsAt) - Date.now(); expect(left).toBeGreaterThan(0); expect(left).toBeLessThan(32 * 864e5);
    expect(s.wins).toBe(2); expect(s.tier.name).toBe('ทองแดง'); expect(s.prev).toMatchObject({ wins: 0, claimable: false, reward: 0 });
  });
  it('previous season: claim pays the tier reward once', async () => {
    const { eco, key, db, pid, oid } = await setup();
    for (let i = 0; i < 3; i++) await match(db, pid, oid, true, 1);
    const s = await eco.season(key);
    expect(s.prev).toMatchObject({ wins: 3, claimable: true, reward: 50 });
    const before = (await eco.me(key)).points;
    expect(await eco.claimSeason(key)).toMatchObject({ ok: true, tier: 'เงิน', points: 50 });
    expect((await eco.me(key)).points).toBe(before + 50);
    await expect(eco.claimSeason(key)).rejects.toMatchObject({ code: 409 });
    expect((await eco.season(key)).prev).toMatchObject({ claimed: true, claimable: false });
    expect((await db.query(`SELECT points, ref FROM economy_ledger WHERE kind='season'`)).rows).toHaveLength(1);
  });
  it('no rewarded match last season = no claim; losses only still pay bronze', async () => {
    const { eco, key, db, pid, oid } = await setup();
    await expect(eco.claimSeason(key)).rejects.toMatchObject({ code: 409 });
    await match(db, pid, oid, false, 1);
    expect(await eco.claimSeason(key)).toMatchObject({ tier: 'ทองแดง', points: 20 });
  });
  it('matches from two seasons ago are ignored', async () => {
    const { eco, key, db, pid, oid } = await setup();
    await match(db, pid, oid, true, 2);
    expect((await eco.season(key)).prev).toMatchObject({ wins: 0, claimable: false });
    await expect(eco.claimSeason(key)).rejects.toMatchObject({ code: 409 });
  });

  describe('season rewards v2 (flag season_rewards)', () => {
    const on = (db: PGlite) => db.query(`INSERT INTO feature_flags(key,enabled) VALUES ('season_rewards',true) ON CONFLICT (key) DO UPDATE SET enabled=true`);
    it('flag OFF: nothing changes (1 match is enough, no card)', async () => {
      const { eco, key, db, pid, oid } = await setup();
      for (let i = 0; i < 30; i++) await match(db, pid, oid, true, 1);
      expect((await eco.season(key)).v2).toBeNull();
      const r: any = await eco.claimSeason(key); expect(r.tier).toBe('เพชร'); expect(r.card).toBeUndefined();
    });
    it('flag ON: needs 20 matches; below that is refused and not claimable', async () => {
      const { eco, key, db, pid, oid } = await setup(); await on(db);
      for (let i = 0; i < 19; i++) await match(db, pid, oid, true, 1);
      const s: any = await eco.season(key);
      expect(s.v2).toMatchObject({ minMatches: 20 }); expect(s.prev).toMatchObject({ matches: 19, claimable: false });
      await expect(eco.claimSeason(key)).rejects.toMatchObject({ code: 409 });
      await match(db, pid, oid, true, 1);
      expect((await eco.season(key)).prev).toMatchObject({ claimable: true });
    });
    it('flag ON: diamond tier also gets one rare card (once), lower tier gets none', async () => {
      const { eco, key, db, pid, oid } = await setup(); await on(db);
      await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status,support,in_draw,draw_tier) VALUES
        ('SPL-S01','s1','spell','x','published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'rare')`);
      for (let i = 0; i < 30; i++) await match(db, pid, oid, true, 1);
      const r: any = await eco.claimSeason(key);
      expect(r.tier).toBe('เพชร'); expect(r.card).toMatchObject({ id: 'SPL-S01', dup: false });
      expect((await db.query(`SELECT qty FROM player_cards WHERE card_id='SPL-S01'`)).rows).toEqual([{ qty: 1 }]);
      expect((await db.query(`SELECT 1 FROM economy_ledger WHERE kind='season_card'`)).rows).toHaveLength(1);
      await expect(eco.claimSeason(key)).rejects.toMatchObject({ code: 409 });
      expect((await db.query(`SELECT 1 FROM economy_ledger WHERE kind='season_card'`)).rows).toHaveLength(1);
    });
    it('flag ON: silver tier with 20 matches gets Point only', async () => {
      const { eco, key, db, pid, oid } = await setup(); await on(db);
      for (let i = 0; i < 17; i++) await match(db, pid, oid, false, 1);
      for (let i = 0; i < 3; i++) await match(db, pid, oid, true, 1);
      const r: any = await eco.claimSeason(key); expect(r).toMatchObject({ tier: 'เงิน', points: 50 }); expect(r.card).toBeUndefined();
    });
  });
});
