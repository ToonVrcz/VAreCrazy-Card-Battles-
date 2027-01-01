import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { Economy, copyCap, DUP_REFUND } from '../src/server/economy';
import { validateDeck, validateFreeCopies } from '../src/engine/deck-view';
import { seedPool, legalDeck } from './helpers/seed-pool';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const eco = new Economy(svc), p = await eco.createProfile(), id = await eco.resolveRequired(p.key);
  return { db, svc, eco, rooms: new Rooms(svc), key: p.key, id };
}
const pts = async (w: any) => (await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points as number;

describe('single-copy rules (owner 2026-12-16)', () => {
  it('copy caps: a draw adds at most 2 of a Lv.15 character (1 is free), 3 of a spell/trap; refunds stay far below the draw price', () => {
    expect(copyCap('character')).toBe(2); expect(copyCap('spell')).toBe(3); expect(copyCap('trap')).toBe(3);
    expect(Math.max(...Object.values(DUP_REFUND))).toBeLessThan(200);
    const expected = 0.58 * DUP_REFUND.common + 0.24 * DUP_REFUND.uncommon + 0.12 * DUP_REFUND.rare + 0.045 * DUP_REFUND.epic + 0.015 * DUP_REFUND.legendary;
    expect(expected / 100).toBeLessThan(0.3);   // even if every draw were a duplicate, the player gets back well under a third of the price
  });
  it('validateFreeCopies: 1 copy of each free Lv.15 character, more only with draw-won copies', () => {
    const pool = seedPool(), ids = [...pool.values()].filter(c => c.type === 'character' && c.level === 15).map(c => c.id), a = ids[0];
    expect(validateFreeCopies([a, ids[1]], pool, null)).toBeNull();
    expect(validateFreeCopies([a, a], pool, null)).toMatch(/ใส่ได้ 1 ใบ/);
    expect(validateFreeCopies([a, a], pool, new Map([[a, 1]]))).toBeNull();
    expect(validateFreeCopies([a, a, a], pool, new Map([[a, 1]]))).toMatch(/ใส่ได้ 2 ใบ/);
    expect(validateFreeCopies([a, a, a], pool, new Map([[a, 2]]))).toBeNull();
    expect(validateFreeCopies([a, a, a], pool, new Map([[a, 5]]))).toBeNull();   // beta inventory / rule cap of 3 is checked by validateDeck, not here
    const sp = [...pool.values()].find(c => c.type === 'spell')!.id; expect(validateFreeCopies([sp, sp], pool, null)).toMatch(/ใส่ได้ 1 ใบ/); expect(validateFreeCopies([sp, sp], pool, new Map([[sp, 1]]))).toBeNull();   // plain spells/traps/Evolution/Fusion: 1 free copy too (owner 2026-12-16)
    for (const t of ['trap', 'evolution', 'fusion']) { const x = [...pool.values()].find(c => c.type === t && !c.support)!.id; expect(validateFreeCopies([x, x], pool, null)).toMatch(/ใส่ได้ 1 ใบ/); }
  });
  it('the three official decks are legal (40 cards, one copy of each Lv.15 character)', () => {
    const pool = seedPool(), sql = readFileSync('db/migrations/091_evo_fusion_shop.up.sql', 'utf8'), decks = [...sql.matchAll(/cards='(\[[^\]]*\])'::jsonb WHERE official/g)].map(m => JSON.parse(m[1]) as string[]);
    expect(decks).toHaveLength(3);
    for (const d of decks) { expect(d).toHaveLength(40); expect(validateDeck(d, pool)).toBeNull(); expect(validateFreeCopies(d, pool, null)).toBeNull(); }
  });
  it('server refuses a 2nd copy of a free Lv.15 character for a new profile, and accepts one with a draw-won copy', async () => {
    const w = await world(), { pool } = await (w.rooms as any).loadPool(), l15 = pool.filter((c: any) => c.type === 'character' && c.level === 15).map((c: any) => c.id) as string[];
    const base = legalDeck(new Map(pool.map((c: any) => [c.id, c])) as any), two = base.slice(); two[1] = two[0];
    await expect(w.rooms.checkDecksFor(w.id, two, null, pool)).rejects.toMatchObject({ code: 400 });
    await expect(w.rooms.checkDecksFor(w.id, base, null, pool)).resolves.toBeTruthy();
    await w.db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1)`, [w.id, two[0]]);
    await expect(w.rooms.checkDecksFor(w.id, two, null, pool)).resolves.toBeTruthy();
    expect(l15.length).toBeGreaterThanOrEqual(40);
  }, 120000);
  it('draw: Lv.15 characters are in the pool; the 3rd copy of a character gives the duplicate refund instead', async () => {
    const w = await world();
    await w.db.exec(`UPDATE cards SET in_draw=false; UPDATE cards SET in_draw=true, draw_tier='common', status='published' WHERE character_id='BOBO-015'`);
    const p0 = await pts(w), price = await w.eco.drawPrice();
    const r1 = await w.eco.draw(w.key, 1), r2 = await w.eco.draw(w.key, 1);
    expect(r1.cards[0]).toMatchObject({ id: 'BOBO-015', type: 'character', owned: 1 }); expect(r2.cards[0].owned).toBe(2);
    const r3 = await w.eco.draw(w.key, 1);
    expect(r3.cards[0]).toMatchObject({ id: 'BOBO-015', dup: true, refund: DUP_REFUND.common, owned: 2 }); expect(r3.refunded).toBe(DUP_REFUND.common);
    expect(await pts(w)).toBe(p0 - 3 * price + DUP_REFUND.common);
    expect((await w.db.query(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id='BOBO-015'`, [w.id])).rows[0].qty).toBe(2);
    expect((await w.db.query(`SELECT count(*)::int n FROM economy_ledger WHERE player_id=$1 AND kind='draw_refund'`, [w.id])).rows[0].n).toBe(1);
  }, 120000);
  it('migration 087 puts all 42 Lv.15 characters into the pool as 17 common / 15 uncommon / 10 rare, and the down migration undoes it', async () => {
    const w = await world(), q = () => w.db.query(`SELECT draw_tier t, count(*)::int n FROM cards WHERE card_type='character' AND level=15 AND in_draw AND chain_id NOT IN (SELECT id FROM evolution_chains WHERE key IN ('note','lego','melody','nene','kk','cat','copter','alpha-mother','wolf-cub','forest-seeker','relic-keeper','disciple','moonfang','cloaked-copter','alpha-hound','map-keeper','crystal-warden','lantern-child','choir-sister','pilgrim','bubble-sprite','feast-knight','shade-broker','forge-apprentice','mist-walker','lost-soul','lamp-nurse','cave-cub','page-sprite','harbor-boatman','ember-squire','market-cat','rain-courier','mirror-scribe','vine-golem','book-ghost')) GROUP BY 1 ORDER BY 1`);   // the 6 characters added by migration 095 are outside 087
    await w.db.exec(readFileSync('db/migrations/087_lv15_draw_pool.up.sql', 'utf8'));
    expect(Object.fromEntries((await q()).rows.map((r: any) => [r.t, r.n]))).toEqual({ common: 17, uncommon: 15, rare: 10 });
    await w.db.exec(readFileSync('db/migrations/087_lv15_draw_pool.down.sql', 'utf8'));
    expect((await q()).rows).toHaveLength(0);
  }, 120000);
  it('Evolution/Fusion cards are sold at 100 Point (2 copies max) and plain spells/traps can sit in the draw pool with cap 2', async () => {
    const w = await world();
    await w.db.query(`UPDATE cards SET status='published', shop_price_points=100 WHERE card_type IN ('evolution','fusion')`);
    await w.db.query(`UPDATE cards SET status='published', in_draw=true, draw_tier='rare' WHERE character_id='SPL-007'`);
    await w.db.query(`UPDATE players SET points=1000 WHERE id=$1`, [w.id]);
    const items = (await w.eco.shop(w.key)).items as any[], evo = items.find(i => i.id === 'EVO-001'), fus = items.find(i => i.id === 'FUS-001');
    expect(evo).toMatchObject({ price: { currency: 'points', amount: 100 }, cap: 2 }); expect(fus).toBeTruthy();
    expect(items.find(i => i.id === 'SPL-001')).toBeUndefined();   // plain spells are not sold
    await w.eco.buy(w.key, 'EVO-001'); await w.eco.buy(w.key, 'EVO-001');
    await expect(w.eco.buy(w.key, 'EVO-001')).rejects.toMatchObject({ code: 409 });
    const pool = (await w.eco.drawInfo(w.key)).pool as any[]; expect(pool.find(c => c.id === 'SPL-007')).toMatchObject({ tier: 'rare', cap: 2 });
  });
});
