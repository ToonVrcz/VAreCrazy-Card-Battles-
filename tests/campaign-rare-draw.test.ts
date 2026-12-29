import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Campaign, storyDrawTier, storyTiersFor } from '../src/server/campaign';
import { getScript } from '../src/server/campaign-script';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  const eco = new Economy(svc), p = await eco.createProfile(), id = await eco.resolveRequired(p.key);
  return { db, camp: new Campaign(svc), key: p.key, id };
}
const clear = (db: any, id: string, duel: string) => db.query(`INSERT INTO campaign_progress(player_id,story_id,duel_id) VALUES ($1,'follow-you',$2)`, [id, duel]);
const seed = (db: any) => db.query(`DELETE FROM cards WHERE character_id IN ('SPL-R01','SPL-R02')`).then(() => db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status,support,in_draw,draw_tier) VALUES
 ('SPL-R01','r1','spell','x','published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'rare'),
 ('SPL-R02','r2','spell','x','published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'rare')`));

describe('story draw tier boost (owner 2026-12-14: +10% higher tier)', () => {
  it('rolls map to 90% rare, 7.5% epic, 2.5% legendary', () => {
    expect(storyDrawTier(0)).toBe('rare'); expect(storyDrawTier(89.99)).toBe('rare');
    expect(storyDrawTier(90)).toBe('epic'); expect(storyDrawTier(97.49)).toBe('epic');
    expect(storyDrawTier(97.5)).toBe('legendary'); expect(storyDrawTier(99.99)).toBe('legendary');
  });
});

const DUELS = () => getScript('follow-you')!.duels.map(d => d.id);
const run = async (db: any, id: string, level: string, skip: string[] = []) => { for (const d of DUELS().filter(x => !skip.includes(x))) await db.query(`INSERT INTO campaign_run(player_id,story_id,level,duel_id) VALUES ($1,'follow-you',$2,$3) ON CONFLICT DO NOTHING`, [id, level, d]); };

describe('story reward tiers per level (owner 2026-12-16)', () => {
  it('easy = common/uncommon first, normal = rare first, hard keeps the 90/7.5/2.5 boost', () => {
    expect(storyTiersFor('easy', 10)[0]).toBe('common'); expect(storyTiersFor('easy', 90)[0]).toBe('uncommon');
    expect(storyTiersFor('normal', 10)[0]).toBe('rare'); expect(storyTiersFor('normal', 99)[0]).toBe('rare');
    expect(storyTiersFor('hard', 10)[0]).toBe('rare'); expect(storyTiersFor('hard', 95)[0]).toBe('epic'); expect(storyTiersFor('hard', 99)[0]).toBe('legendary');
  });
});

describe('story reward draw (one per finished run, repeatable)', () => {
  it('migration 086 up and down are reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    expect((await db.query(`SELECT to_regclass('public.campaign_run') t`)).rows[0].t).not.toBeNull();
    await db.exec(readFileSync('db/migrations/086_story_levels.down.sql', 'utf8'));
    expect((await db.query(`SELECT to_regclass('public.campaign_run') t`)).rows[0].t).toBeNull();
    await db.exec(readFileSync('db/migrations/086_story_levels.up.sql', 'utf8'));
    expect((await db.query(`SELECT to_regclass('public.campaign_run') t`)).rows[0].t).not.toBeNull();
  }, 60000);
  it('not eligible until EVERY duel of the run is cleared; claiming early is refused', async () => {
    const w = await world();
    expect(await w.camp.rareDraw(w.key, 'follow-you', 'hard')).toMatchObject({ eligible: false, claimed: false, card: null });
    await run(w.db, w.id, 'hard', ['final-godwa']);
    expect((await w.camp.rareDraw(w.key, 'follow-you', 'hard')).eligible).toBe(false);
    await expect(w.camp.claimRareDraw(w.key, 'follow-you', 'hard')).rejects.toMatchObject({ code: 403 });
  }, 60000);
  it('the fixed-deck opening duel is not required: the six paying duels of the quick list finish a run (player report 2026-12-29)', async () => {
    const w = await world(); await seed(w.db);
    await run(w.db, w.id, 'hard', ['opening-godwa']);
    expect((await w.camp.levels(w.key, 'follow-you')).levels.hard).toMatchObject({ cleared: 6, total: 6, ready: true });
    expect((await w.camp.rareDraw(w.key, 'follow-you', 'hard')).eligible).toBe(true);
    expect((await w.camp.claimRareDraw(w.key, 'follow-you', 'hard')).ok).toBe(true);
  });
  it('each level keeps its own run: finishing easy does not unlock the hard draw', async () => {
    const w = await world(); await run(w.db, w.id, 'easy');
    expect((await w.camp.rareDraw(w.key, 'follow-you', 'easy')).eligible).toBe(true);
    expect((await w.camp.rareDraw(w.key, 'follow-you', 'hard')).eligible).toBe(false);
    const lv = (await w.camp.levels(w.key, 'follow-you')).levels;
    expect(lv.easy).toMatchObject({ ready: true, draws: 0 }); expect(lv.hard).toMatchObject({ ready: false, cleared: 0 });
  }, 60000);
  it('a finished run gives one card of the level tier, resets the run, and the story can be finished again for another draw', async () => {
    const w = await world(); await seed(w.db); await run(w.db, w.id, 'normal');
    const r = await w.camp.claimRareDraw(w.key, 'follow-you', 'normal');
    expect(r.ok).toBe(true); expect(r.level).toBe('normal'); expect(r.card.tier).toBe('rare'); expect(r.card.owned).toBe(1);
    expect((await w.camp.rareDraw(w.key, 'follow-you', 'normal')).eligible).toBe(false);   // run spent
    await expect(w.camp.claimRareDraw(w.key, 'follow-you', 'normal')).rejects.toMatchObject({ code: 403 });
    await run(w.db, w.id, 'normal');   // played through again
    const r2 = await w.camp.claimRareDraw(w.key, 'follow-you', 'normal');
    expect(r2.ok).toBe(true);
    expect((await w.db.query(`SELECT count(*)::int n FROM campaign_rewards WHERE player_id=$1 AND level='normal' AND kind='rare_draw'`, [w.id])).rows[0].n).toBe(2);
  }, 60000);
  it('easy draws a common/uncommon card', async () => {
    const w = await world(); await seed(w.db); await run(w.db, w.id, 'easy');
    await w.db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,status,support,in_draw,draw_tier) VALUES
     ('SPL-C01','c1','spell','x','published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'common')`);
    const r = await w.camp.claimRareDraw(w.key, 'follow-you', 'easy');
    expect(['common', 'uncommon']).toContain(r.card.tier);   // a common/uncommon card exists, so the rare ones are not used
  }, 60000);
  it('a profile holding every pool card at its cap gets the duplicate refund instead of a card, and the run is spent', async () => {
    const w = await world(); await seed(w.db); await run(w.db, w.id, 'hard');
    const pool = (await w.db.query(`SELECT character_id id, card_type type, draw_tier tier FROM cards WHERE in_draw AND status='published' AND (support IS NOT NULL OR (card_type='character' AND level=15)) AND draw_tier IN ('common','uncommon','rare','epic','legendary')`)).rows;
    for (const c of pool) await w.db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,3) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=3`, [w.id, c.id]);
    expect(pool.length).toBeGreaterThan(0);
    const p0 = (await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points;
    const r = await w.camp.claimRareDraw(w.key, 'follow-you', 'hard');
    expect(r.card.dup).toBe(true); expect(r.card.refund).toBeGreaterThan(0);
    expect((await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points).toBe(p0 + r.card.refund);
    expect((await w.camp.rareDraw(w.key, 'follow-you', 'hard')).eligible).toBe(false);
  }, 60000);
  it('existing progress becomes a hard-level run for players who never claimed (migration seed)', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage'), eco = new Economy(svc), p = await eco.createProfile(), id = await eco.resolveRequired(p.key);
    await db.exec(readFileSync('db/migrations/086_story_levels.down.sql', 'utf8'));
    for (const d of DUELS()) await db.query(`INSERT INTO campaign_progress(player_id,story_id,duel_id) VALUES ($1,'follow-you',$2)`, [id, d]);
    await db.exec(readFileSync('db/migrations/086_story_levels.up.sql', 'utf8'));
    expect((await new Campaign(svc).rareDraw(p.key, 'follow-you', 'hard')).eligible).toBe(true);
  }, 60000);
});
