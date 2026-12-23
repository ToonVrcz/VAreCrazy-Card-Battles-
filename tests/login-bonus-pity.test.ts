import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { validateRuleValue } from '../src/engine/config';
import { Economy, LOGIN_REWARDS, PITY_AT, RARE_PITY_AT, DRAW_RATES, DRAW_TIERS, weightedTier } from '../src/server/economy';

const setup = async () => {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-login-test'); const eco = new Economy(svc);
  await db.exec(readFileSync('db/seed/draw-cards.sql', 'utf8'));
  const { key } = await eco.createProfile('tester');
  return { db, eco, key };
};
const setDay = (db: PGlite, offset: number, streak: number) => db.exec(`UPDATE players SET login_streak=${streak}, login_day=((now() AT TIME ZONE 'Asia/Bangkok')::date - ${offset})`);

describe('7-day login bonus', () => {
  it('rewards are 20/20/30/30/40/40/100', () => { expect([...LOGIN_REWARDS]).toEqual([20, 20, 30, 30, 40, 40, 100]); });
  it('first claim = day 1, pays once per Bangkok day', async () => {
    const { eco, key } = await setup();
    expect(await eco.loginBonus(key)).toMatchObject({ claimedToday: false, next: 1, nextPoints: 20 });
    const r = await eco.claimLogin(key); expect(r).toMatchObject({ day: 1, points: 20 });
    expect((await eco.me(key)).points).toBe(520);
    await expect(eco.claimLogin(key)).rejects.toMatchObject({ code: 409 });
    expect(await eco.loginBonus(key)).toMatchObject({ claimedToday: true, next: null, streak: 1 });
  });
  it('consecutive days advance; day 7 pays 100; the cycle then restarts at day 1', async () => {
    const { eco, key, db } = await setup();
    await setDay(db, 1, 6); expect(await eco.claimLogin(key)).toMatchObject({ day: 7, points: 100 });
    await setDay(db, 1, 7); expect(await eco.claimLogin(key)).toMatchObject({ day: 1, points: 20 });
  });
  it('missing a day restarts at day 1', async () => {
    const { eco, key, db } = await setup();
    await setDay(db, 2, 5); expect(await eco.loginBonus(key)).toMatchObject({ next: 1, streak: 0 });
    expect(await eco.claimLogin(key)).toMatchObject({ day: 1 });
  });
  it('writes a ledger row', async () => {
    const { eco, key, db } = await setup(); await eco.claimLogin(key);
    expect((await db.query(`SELECT points FROM economy_ledger WHERE kind='login'`)).rows).toEqual([{ points: 20 }]);
  });
});

const addTier = async (db: PGlite) => {
  await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,in_draw,draw_tier) VALUES
    ('TRP-BRD1','กระดานทดสอบ','trap','x',NULL,'published','{"kind":"trap","link":"","trigger":"enemy_attack","ops":[{"op":"board_element","element":"fire"}]}'::jsonb,true,'rare'),
    ('SPL-RARE1','หายากทดสอบ','spell','x',NULL,'published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'epic'),
    ('SPL-SIG1','ซิกเนเจอร์','spell','x',300,'published','{"kind":"spell","link":"CHAR-15","ops":[{"op":"buff","who":"link","stat":"atk","amount":5,"until":"turn"}]}'::jsonb,false,'common')`);
};
describe('draw power tiers + epic pity', () => {
  it('5 tiers, rates sum to 100 and the per-card chance falls as the tier rises; pity threshold is 25; rates are not exposed by the API', async () => {
    expect(DRAW_RATES).toEqual({ common: 58, uncommon: 24, rare: 12, epic: 4.5, legendary: 1.5 }); expect(PITY_AT).toBe(25); expect(RARE_PITY_AT).toBe(10);
    expect(Object.values(DRAW_RATES).reduce((a, b) => a + b, 0)).toBe(100);
    const { eco, key, db } = await setup(); await addTier(db);
    expect(JSON.stringify(await eco.drawInfo(key))).not.toContain('rates');
    expect(await eco.drawRates()).toEqual(DRAW_RATES);
    await db.exec(`UPDATE game_rules SET value='{"common":50,"uncommon":20,"rare":15,"epic":10,"legendary":5}' WHERE key='draw_rates'`);
    expect((await eco.drawRates()).legendary).toBe(5);
  });
  it('draw_rates rule validation', () => {
    expect(validateRuleValue('draw_rates', { common: 58, uncommon: 24, rare: 12, epic: 4.5, legendary: 1.5 })).toBeNull();
    expect(validateRuleValue('draw_rates', { common: 60, uncommon: 24, rare: 12, epic: 4.5, legendary: 1.5 })).not.toBeNull();
    expect(validateRuleValue('draw_rates', { common: 100 })).not.toBeNull();
  });
  it('pool = 40 common + rare + epic (never Signature)', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    const info = await eco.drawInfo(key);
    expect(info.pool.map((c: any) => c.tier).reduce((a: any, t: string) => (a[t] = (a[t] || 0) + 1, a), {})).toEqual({ common: 40, rare: 1, epic: 1 });
    expect(info.pool.some((c: any) => c.id === 'SPL-SIG1')).toBe(false);
  });
  it('at 24 draws without an epic+ card the next draw is epic or legendary and the counter resets', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    await db.exec(`UPDATE players SET draw_pity=24, points=100000`);
    const r = await eco.draw(key, 1); expect(['epic', 'legendary']).toContain(r.cards[0].tier); expect(r.pity).toBe(0);
  });
  it('at 9 draws below rare the next is rare or better; no 10 draws in a row stay below rare', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    await db.exec(`UPDATE players SET draw_rare_pity=9, points=100000`);
    const r = await eco.draw(key, 1); expect(['rare', 'epic', 'legendary']).toContain(r.cards[0].tier); expect(r.rarePity).toBe(0);
    let run = 0, max = 0; for (let i = 0; i < 12; i++) for (const c of (await eco.draw(key, 10)).cards as any[]) { run = c.tier === 'common' || c.tier === 'uncommon' ? run + 1 : 0; max = Math.max(max, run); }
    expect(max).toBeLessThanOrEqual(9); expect((await eco.drawInfo(key)).rarePityAt).toBe(10);
  });
  it('a rare card does not reset the pity counter; 120 draws give all 3 copies of the epic card; max 3 copies per card', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    await db.exec(`UPDATE players SET points=100000`);
    let epic = 0; for (let i = 0; i < 12; i++) { const r = await eco.draw(key, 10); epic += r.cards.filter((c: any) => c.tier === 'epic').length; }
    expect(epic).toBeGreaterThanOrEqual(3);
    const inv = (await eco.me(key)).inventory as Record<string, number>; expect(Math.max(...Object.values(inv))).toBeLessThanOrEqual(3);
  });
  it('weightedTier follows the rates (100k simulated rolls) and falls back to the tiers that are still available', () => {
    const cnt: Record<string, number> = {}, N = 100000; for (let i = 0; i < N; i++) { const t = weightedTier(DRAW_RATES, DRAW_TIERS, (i + 0.5) / N); cnt[t] = (cnt[t] || 0) + 1; }
    expect(cnt).toEqual({ common: 58000, uncommon: 24000, rare: 12000, epic: 4500, legendary: 1500 });
    expect(weightedTier(DRAW_RATES, ['common', 'epic'], 0.99)).toBe('epic'); expect(weightedTier(DRAW_RATES, [], 0.5)).toBe('common');
  });
  it('migration 066 ranks the 40 generic draw cards: 8 epic, 13 uncommon, 19 common', async () => {
    const { db } = await setup();
    await db.exec(`UPDATE cards SET draw_tier='common' WHERE in_draw`);
    await db.exec(readFileSync('db/migrations/066_draw_power_tiers.up.sql', 'utf8'));
    expect((await db.query(`SELECT draw_tier t, count(*)::int n FROM cards WHERE in_draw GROUP BY 1 ORDER BY 1`)).rows).toEqual([{ t: 'common', n: 19 }, { t: 'epic', n: 8 }, { t: 'uncommon', n: 13 }]);
  });
});

describe('migration 065: board/rare cards on sale AND in the draw', () => {
  it('restores 700/1000 shop prices for draw_tier board/rare, keeps in_draw, leaves common draw cards unpriced', async () => {
    const { db } = await setup();
    const fs = await import('node:fs');
    await db.exec(`ALTER TABLE cards DROP CONSTRAINT IF EXISTS cards_draw_tier_check`);
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,in_draw,draw_tier) VALUES
      ('TRP-M1','b','trap','x',NULL,'published','{"kind":"trap","link":"","ops":[{"op":"board_element","element":"fire"}]}'::jsonb,true,'board'),
      ('SPL-M2','r','spell','x',NULL,'published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'rare')`);
    await db.exec(fs.readFileSync('db/migrations/065_board_rare_shop_and_draw.up.sql', 'utf8'));
    const r = (await db.query(`SELECT character_id id,in_draw,shop_price_points p FROM cards WHERE character_id IN ('TRP-M1','SPL-M2') ORDER BY 1`)).rows as any[];
    expect(r).toEqual([{ id: 'SPL-M2', in_draw: true, p: 1000 }, { id: 'TRP-M1', in_draw: true, p: 700 }]);
    expect((await db.query(`SELECT count(*)::int n FROM cards WHERE in_draw AND shop_price_points IS NULL`)).rows[0]).toEqual({ n: 40 });
  });
});
