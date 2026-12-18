import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, DUP_REFUND } from '../src/server/economy';
import { settleCampaign } from '../src/server/campaign-settle';
const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  const eco = new Economy(svc), p = await eco.createProfile(), id = await eco.resolveRequired(p.key);
  return { db, id };
}
const CARD = '1GOKU-015';
const meta = (): any => ({ campaign: { story: 'adventure', duel: 'a1-06', pays: true, item: null, rewardCard: CARD, level: 'easy', tier: 'easy' } });
const settle = (w: any, m: any) => w.db.transaction((tx: any) => settleCampaign(tx, [w.id, null], { winner: 0 } as any, m));
const qty = async (w: any) => Number((await w.db.query(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [w.id, CARD])).rows[0]?.qty ?? 0);

describe('Adventure boss reward card', () => {
  it('first clear gives the boss card once (2/3 with the free copy), a rematch gives none', async () => {
    const w = await world(), m = meta(); await settle(w, m);
    expect(m.campaignResult.card).toEqual({ id: CARD, granted: true, refund: 0 }); expect(await qty(w)).toBe(1);
    const m2 = meta(); await settle(w, m2); expect(m2.campaignResult.card).toBeUndefined(); expect(await qty(w)).toBe(1);
  }, 60000);
  it('a player already at the cap gets the duplicate Point refund instead', async () => {
    const w = await world(); await w.db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,2)`, [w.id, CARD]);
    const p0 = (await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points, m = meta(); await settle(w, m);
    const refund = m.campaignResult.card.refund; expect(m.campaignResult.card.granted).toBe(false); expect(Object.values(DUP_REFUND)).toContain(refund); expect(await qty(w)).toBe(2);
    const p1 = (await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points; expect(p1).toBe(p0 + m.campaignResult.paid + refund);
  }, 60000);
  it('a loss gives no card', async () => {
    const w = await world(), m = meta(); await w.db.transaction((tx: any) => settleCampaign(tx, [w.id, null], { winner: 1 } as any, m));
    expect(m.campaignResult.card).toBeUndefined(); expect(await qty(w)).toBe(0);
  }, 60000);
});
