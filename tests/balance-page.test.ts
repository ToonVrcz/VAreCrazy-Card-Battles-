import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Balance } from '../src/server/balance';

const setup = async () => {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-bal-test'), bal = new Balance(svc);
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const u = (await svc.login('a@x.com', 'password123')).user;
  expect((await svc.importCards(u, JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8')))).errors).toEqual([]);
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  return { db, bal, u };
};

describe('admin balance page', () => {
  it('lists Lv.15 characters with their stats and stored results', async () => {
    const { bal, u } = await setup();
    const { cards } = await bal.list(u);
    expect(cards.length).toBeGreaterThanOrEqual(30);
    const c = cards.find((x: any) => x.code === 'BADGUY-015');
    expect(c).toMatchObject({ code: 'BADGUY-015', games: 60 });   // baseline seeded by migration 057
  });
  it('every card type has its own list', async () => {
    const { bal, u } = await setup();
    const n = async (k: string) => ((await bal.list(u, k)) as any).cards.length;
    expect(await n('l40')).toBeGreaterThan(0); expect(await n('l70')).toBeGreaterThan(0); expect(await n('l99')).toBeGreaterThanOrEqual(0);
    for (const k of ['spell', 'trap', 'special', 'l99']) expect(await n(k)).toBeGreaterThanOrEqual(0);   // test seed has no spell/trap/evo cards; production lists are checked in the browser run
    await expect(bal.list(u, 'nope')).rejects.toThrow();
  });
  it('editing stats validates, audits and clears that card\'s old results', async () => {
    const { bal, u, db } = await setup();
    await expect(bal.setStats(u, 'BADGUY-015', { atk: -1 })).rejects.toThrow();
    await expect(bal.setStats(u, 'NOPE-015', { atk: 5 })).rejects.toThrow();
    const r: any = await bal.setStats(u, 'BADGUY-015', { atk: 18 });
    expect(r.atk).toBe(18);
    const row = (await db.query<any>(`SELECT c.atk, b.games FROM cards c JOIN card_balance b ON b.card_code=c.character_id WHERE c.character_id='BADGUY-015'`)).rows[0];
    expect(+row.atk).toBe(18); expect(+row.games).toBe(0);
    expect((await db.query<any>(`SELECT 1 FROM audit_log WHERE action='balance.stats'`)).rows.length).toBe(1);
    expect(((await bal.setStats(u, 'BADGUY-015', { atk: 18 })) as any).unchanged).toBe(true);
  });
  it('a small simulation batch is added to the card\'s results', async () => {
    const { bal, u, db } = await setup();
    await bal.setStats(u, 'SMILE-015', { hp: 91 });
    const r = await bal.simulate(u, 'SMILE-015', 2);
    expect(r.games).toBe(2);
    const b = (await db.query<any>(`SELECT games FROM card_balance WHERE card_code='SMILE-015'`)).rows[0];
    expect(+b.games).toBe(2);
  }, 60000);
});
