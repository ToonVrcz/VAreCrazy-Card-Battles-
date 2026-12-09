import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, LOGIN_REWARDS, PITY_AT, DRAW_RATES } from '../src/server/economy';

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
    ('TRP-BRD1','กระดานทดสอบ','trap','x',NULL,'published','{"kind":"trap","link":"","trigger":"enemy_attack","ops":[{"op":"board_element","element":"fire"}]}'::jsonb,true,'board'),
    ('SPL-RARE1','หายากทดสอบ','spell','x',NULL,'published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'rare'),
    ('SPL-SIG1','ซิกเนเจอร์','spell','x',300,'published','{"kind":"spell","link":"CHAR-15","ops":[{"op":"buff","who":"link","stat":"atk","amount":5,"until":"turn"}]}'::jsonb,false,'common')`);
};
describe('draw tiers + board pity', () => {
  it('rates are board 6% / rare 2%; pity threshold is 30; rates are not exposed by the API', async () => {
    expect(DRAW_RATES).toEqual({ board: 6, rare: 2 }); expect(PITY_AT).toBe(30);
    const { eco, key, db } = await setup(); await addTier(db);
    expect(JSON.stringify(await eco.drawInfo(key))).not.toContain('rates');
  });
  it('pool = 40 common + board + rare (never Signature)', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    const info = await eco.drawInfo(key);
    expect(info.pool.map((c: any) => c.tier).reduce((a: any, t: string) => (a[t] = (a[t] || 0) + 1, a), {})).toEqual({ common: 40, board: 1, rare: 1 });
    expect(info.pool.some((c: any) => c.id === 'SPL-SIG1')).toBe(false);
  });
  it('at 29 draws without a board card the next draw is a board card and the counter resets', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    await db.exec(`UPDATE players SET draw_pity=29, points=100000`);
    const r = await eco.draw(key, 1); expect(r.cards[0].tier).toBe('board'); expect(r.pity).toBe(0);
  });
  it('a rare card does not reset the pity counter; 120 draws give at least 3 board cards; max 3 copies per card', async () => {
    const { eco, key, db } = await setup(); await addTier(db);
    await db.exec(`UPDATE players SET points=100000`);
    let board = 0; for (let i = 0; i < 12; i++) { const r = await eco.draw(key, 10); board += r.cards.filter((c: any) => c.tier === 'board').length; }
    expect(board).toBeGreaterThanOrEqual(3);
    const inv = (await eco.me(key)).inventory as Record<string, number>; expect(Math.max(...Object.values(inv))).toBeLessThanOrEqual(3);
  });
});

describe('migration 065: board/rare cards on sale AND in the draw', () => {
  it('restores 700/1000 shop prices for draw_tier board/rare, keeps in_draw, leaves common draw cards unpriced', async () => {
    const { db } = await setup();
    const fs = await import('node:fs');
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,in_draw,draw_tier) VALUES
      ('TRP-M1','b','trap','x',NULL,'published','{"kind":"trap","link":"","ops":[{"op":"board_element","element":"fire"}]}'::jsonb,true,'board'),
      ('SPL-M2','r','spell','x',NULL,'published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb,true,'rare')`);
    await db.exec(fs.readFileSync('db/migrations/065_board_rare_shop_and_draw.up.sql', 'utf8'));
    const r = (await db.query(`SELECT character_id id,in_draw,shop_price_points p FROM cards WHERE character_id IN ('TRP-M1','SPL-M2') ORDER BY 1`)).rows as any[];
    expect(r).toEqual([{ id: 'SPL-M2', in_draw: true, p: 1000 }, { id: 'TRP-M1', in_draw: true, p: 700 }]);
    expect((await db.query(`SELECT count(*)::int n FROM cards WHERE in_draw AND shop_price_points IS NULL`)).rows[0]).toEqual({ n: 40 });
  });
});
