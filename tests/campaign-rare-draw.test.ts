import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Campaign, storyDrawTier } from '../src/server/campaign';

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

describe('story rare draw (one per profile)', () => {
  it('migration 081 up and down are reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    expect((await db.query(`SELECT to_regclass('public.campaign_rewards') t`)).rows[0].t).not.toBeNull();
    await db.exec(readFileSync('db/migrations/081_campaign_rewards.down.sql', 'utf8'));
    expect((await db.query(`SELECT to_regclass('public.campaign_rewards') t`)).rows[0].t).toBeNull();
  }, 60000);
  it('not eligible until the final duel is beaten; claiming early is refused', async () => {
    const w = await world();
    expect(await w.camp.rareDraw(w.key, 'follow-you')).toEqual({ eligible: false, claimed: false, card: null });
    await clear(w.db, w.id, 'pk');
    await expect(w.camp.claimRareDraw(w.key, 'follow-you')).rejects.toMatchObject({ code: 403 });
  }, 60000);
  it('after the final duel: one rare-tier card, added to the collection, and a second claim is refused', async () => {
    const w = await world(); await clear(w.db, w.id, 'final-godwa');
    expect((await w.camp.rareDraw(w.key, 'follow-you')).eligible).toBe(true);
    await seed(w.db);
    const r = await w.camp.claimRareDraw(w.key, 'follow-you');
    expect(r.ok).toBe(true); expect(['rare', 'epic', 'legendary']).toContain(r.card.tier); expect(r.card.owned).toBe(1);
    expect((await w.db.query(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [w.id, r.card.id])).rows[0].qty).toBe(1);
    const st = await w.camp.rareDraw(w.key, 'follow-you');
    expect(st).toMatchObject({ eligible: true, claimed: true, card: { id: r.card.id } });
    await expect(w.camp.claimRareDraw(w.key, 'follow-you')).rejects.toMatchObject({ code: 409 });
    expect((await w.db.query(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [w.id, r.card.id])).rows[0].qty).toBe(1);
  }, 60000);
  it('a profile with every rare card at 3 copies is refused without using up the claim', async () => {
    const w = await world(); await clear(w.db, w.id, 'final-godwa'); await seed(w.db);
    const ids = (await w.db.query(`SELECT character_id id FROM cards WHERE in_draw AND status='published' AND support IS NOT NULL AND draw_tier IN ('rare','epic','legendary')`)).rows.map((x: any) => x.id);
    for (const c of ids) await w.db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,3) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=3`, [w.id, c]);
    expect(ids.length).toBeGreaterThan(0);
    await expect(w.camp.claimRareDraw(w.key, 'follow-you')).rejects.toMatchObject({ code: 409 });
    expect((await w.camp.rareDraw(w.key, 'follow-you')).claimed).toBe(false);
  }, 60000);
});
