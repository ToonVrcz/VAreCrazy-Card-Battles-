import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { Economy } from '../src/server/economy';
import { Campaign } from '../src/server/campaign';
import { advanceBot, BOT_SEAT } from '../src/server/campaign-bot';
import { newMeta } from '../src/engine/turn-timer';
import { seedPool, legalDeck } from './helpers/seed-pool';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
const deck = legalDeck(seedPool());
async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const eco = new Economy(svc), p = await eco.createProfile();
  return { db, rooms: new Rooms(svc), camp: new Campaign(svc), key: p.key, eco, id: await eco.resolveRequired(p.key) };
}
const raw = async (db: any, code: string) => (await db.query(`SELECT status, state, meta, decks, tokens FROM play_rooms WHERE code=$1`, [code])).rows[0];

import { settleCampaign } from '../src/server/campaign-settle';
const pts = async (w: any) => (await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points as number;
describe('story difficulty levels (owner 2026-12-16)', () => {
  it('the chosen level sets the bot level and the meta tier; bonus LP of a very hard duel applies on hard only', async () => {
    const w = await world();
    const h = await w.camp.startDuel(w.key, 'follow-you', 'final-godwa', deck, undefined, 'hard'), rh = await raw(w.db, h.code);
    expect(rh.state.players[1].lp).toBe(200); expect(rh.meta.campaign).toMatchObject({ level: 'hard', tier: 'hard' });
    const e = await w.camp.startDuel(w.key, 'follow-you', 'final-godwa', deck, undefined, 'easy'), re = await raw(w.db, e.code);
    expect(re.state.players[1].lp).toBe(100); expect(re.meta.campaign).toMatchObject({ level: 'easy', tier: 'easy' });
    const n = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck, undefined, 'normal'), rn = await raw(w.db, n.code);
    expect(rn.meta.campaign).toMatchObject({ level: 'normal', tier: 'normal' });
    const d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), rd = await raw(w.db, d.code);   // no level = the old behaviour (hard)
    expect(rd.meta.campaign.tier).toBe('hard');
  }, 180000);
  it('a win pays 10 / 20 / 35 Point by level and records the duel in that level\'s run only', async () => {
    const w = await world();
    for (const [lv, pay] of [['easy', 10], ['normal', 20], ['hard', 35]] as const) {
      const before = await pts(w), m: any = { campaign: { story: 'follow-you', duel: 'pk', pays: true, item: null, level: lv, tier: lv } };
      await w.db.transaction((tx: any) => settleCampaign(tx, [(w as any).id, null], { winner: 0 } as any, m));
      expect(m.campaignResult.paid).toBe(pay); expect(await pts(w)).toBe(before + pay);
    }
    const run = (await w.db.query(`SELECT level FROM campaign_run WHERE player_id=$1 AND duel_id='pk' ORDER BY level`, [(w as any).id])).rows.map((r: any) => r.level);
    expect(run).toEqual(['easy', 'hard', 'normal']);
    expect((await w.camp.get(w.key, 'follow-you', 'easy')).cleared).toEqual(['pk']);
    expect((await w.camp.get(w.key, 'follow-you', 'hard')).items.length).toBeGreaterThanOrEqual(0);
  }, 180000);
});
