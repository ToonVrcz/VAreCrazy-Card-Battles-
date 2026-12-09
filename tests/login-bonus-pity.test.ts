import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, LOGIN_REWARDS, PITY_AT } from '../src/server/economy';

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

describe('draw pity', () => {
  it('pity threshold is 30', () => { expect(PITY_AT).toBe(30); });
  it('at 29 duplicates the next draw is guaranteed to be a card the player does not own, then the counter resets', async () => {
    const { eco, key, db } = await setup();
    const pid = (await db.query(`SELECT id FROM players LIMIT 1`)).rows[0].id as string;
    const ids = (await db.query(`SELECT character_id id FROM cards WHERE in_draw ORDER BY character_id`)).rows.map((r: any) => r.id as string);
    for (const id of ids.slice(1)) await db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1)`, [pid, id]);
    await db.exec(`UPDATE players SET draw_pity=29, points=1000`);
    const r = await eco.draw(key, 1); expect(r.cards[0].id).toBe(ids[0]); expect(r.pity).toBe(0);
  });
  it('a duplicate increases the counter; drawInfo exposes it', async () => {
    const { eco, key, db } = await setup();
    const pid = (await db.query(`SELECT id FROM players LIMIT 1`)).rows[0].id as string;
    const ids = (await db.query(`SELECT character_id id FROM cards WHERE in_draw`)).rows.map((r: any) => r.id as string);
    for (const id of ids) await db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1)`, [pid, id]);   // owns 1 of everything: every draw is a duplicate
    const r = await eco.draw(key, 1); expect(r.pity).toBe(1);
    expect(await eco.drawInfo(key)).toMatchObject({ pity: 1, pityAt: 30 });
  });
});

describe('migration 065: board/rare cards back in the shop', () => {
  it('065.down moves 700/1000 field cards into the draw, 065.up restores their shop prices and leaves the generic draw cards alone', async () => {
    const { db } = await setup();
    const fs = await import('node:fs'); const rd = (n: string) => fs.readFileSync(`db/migrations/${n}`, 'utf8');
    await db.exec(`INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support) VALUES
      ('TRP-M1','b','trap','x',700,'published','{"kind":"trap","link":"","ops":[{"op":"board_element","element":"fire"}]}'::jsonb),
      ('SPL-M2','r','spell','x',1000,'published','{"kind":"spell","link":"","ops":[{"op":"buff","who":"ally","stat":"atk","amount":30,"until":"turn"}]}'::jsonb)`);
    await db.exec(rd('065_shop_board_rare_back.down.sql'));
    let r = (await db.query(`SELECT character_id id,in_draw,shop_price_points p FROM cards WHERE character_id IN ('TRP-M1','SPL-M2') ORDER BY 1`)).rows as any[];
    expect(r).toEqual([{ id: 'SPL-M2', in_draw: true, p: null }, { id: 'TRP-M1', in_draw: true, p: null }]);
    await db.exec(rd('065_shop_board_rare_back.up.sql'));
    r = (await db.query(`SELECT character_id id,in_draw,shop_price_points p FROM cards WHERE character_id IN ('TRP-M1','SPL-M2') ORDER BY 1`)).rows as any[];
    expect(r).toEqual([{ id: 'SPL-M2', in_draw: false, p: 1000 }, { id: 'TRP-M1', in_draw: false, p: 700 }]);
    expect((await db.query(`SELECT count(*)::int n FROM cards WHERE in_draw`)).rows[0]).toEqual({ n: 40 });
  });
});
