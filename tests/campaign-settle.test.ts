import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Rooms } from '../src/server/rooms';
import { Economy } from '../src/server/economy';
import { Campaign } from '../src/server/campaign';
import { settleCampaign } from '../src/server/campaign-settle';
import { CAMPAIGN, POINTS_BY_LEVEL } from '../src/server/campaign-rules';
const HARD = POINTS_BY_LEVEL.hard;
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
  const eco = new Economy(svc), p = await eco.createProfile(), id = await eco.resolveRequired(p.key);
  return { db, rooms: new Rooms(svc), camp: new Campaign(svc), eco, key: p.key, id };
}
const meta = (duel: string, pays = true, item: string | null = null): any => ({ campaign: { story: 'follow-you', duel, pays, item, level: 'normal' } });
const won = (w: 0 | 1): any => ({ winner: w });
const settle = (w: any, m: any, winner: 0 | 1 = 0) => w.db.transaction((tx: any) => settleCampaign(tx, [w.id, null], won(winner), m));
const pts = async (w: any) => (await w.db.query(`SELECT points FROM players WHERE id=$1`, [w.id])).rows[0].points as number;
const ledger = async (w: any) => (await w.db.query(`SELECT points FROM economy_ledger WHERE player_id=$1 AND kind='story'`, [w.id])).rows;
const prog = async (w: any) => (await w.db.query(`SELECT duel_id, wins FROM campaign_progress WHERE player_id=$1`, [w.id])).rows;
const fill = (w: any, n: number) => w.db.query(`INSERT INTO economy_ledger(player_id,kind,points,ref) VALUES ($1,'story',$2,'x')`, [w.id, n]);

describe('campaign settlement', () => {
  it('first win pays the hard rate, clears the duel and grants the item once', async () => {
    const w = await world(), p0 = await pts(w), m = meta('pk', true, 'tumbler'); await settle(w, m);
    expect(m.campaignResult).toEqual({ won: true, paid: HARD, firstClear: true, item: 'tumbler' }); expect(await pts(w)).toBe(p0 + HARD); expect(await prog(w)).toEqual([{ duel_id: 'pk', wins: 1 }]);
    expect((await w.camp.get(w.key, 'follow-you')).items).toEqual(['tumbler']);
  }, 60000);
  it('a rematch win pays again but gives no item and keeps wins counting', async () => {
    const w = await world(); await settle(w, meta('pk', true, 'tumbler')); const m = meta('pk', true, 'tumbler'); await settle(w, m);
    expect(m.campaignResult).toEqual({ won: true, paid: HARD, firstClear: false, item: null }); expect(await prog(w)).toEqual([{ duel_id: 'pk', wins: 2 }]);
  }, 60000);
  it('a loss pays nothing and writes no progress', async () => {
    const w = await world(), p0 = await pts(w), m = meta('pk'); await settle(w, m, 1);
    expect(m.campaignResult.won).toBe(false); expect(await pts(w)).toBe(p0); expect(await prog(w)).toEqual([]); expect(await ledger(w)).toEqual([]);
  }, 60000);
  it('abandoning (leave) is a loss', async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), p0 = await pts(w);
    await w.rooms.leave(d.code, d.token);
    const v: any = await w.rooms.view(d.code, d.token);
    expect(v.status).toBe('finished'); expect(v.campaign.result).toEqual({ won: false, paid: 0, firstClear: false, item: null }); expect(await pts(w)).toBe(p0); expect(await prog(w)).toEqual([]);
  }, 120000);
  it('the opening duel (pays false) clears but pays 0 and writes no ledger row', async () => {
    const w = await world(), p0 = await pts(w), m = meta('opening-godwa', false); await settle(w, m);
    expect(m.campaignResult).toEqual({ won: true, paid: 0, firstClear: true, item: null }); expect(await pts(w)).toBe(p0); expect(await ledger(w)).toEqual([]); expect((await prog(w)).length).toBe(1);
  }, 60000);
  it('a LOSS in the scripted opening duel still clears it (story goes on to the poison scene), no Point, no item', async () => {
    const w = await world(), p0 = await pts(w), m = meta('opening-godwa', false); m.campaign.scripted = true; await settle(w, m, 1);
    expect(m.campaignResult).toEqual({ won: false, paid: 0, firstClear: false, item: null, advance: true }); expect(await pts(w)).toBe(p0); expect(await ledger(w)).toEqual([]);
    expect(await prog(w)).toEqual([{ duel_id: 'opening-godwa', wins: 0 }]);
  }, 60000);
  it('cap: cap-5 paid today -> next win pays 5; cap reached -> pays 0 yet still clears and grants the item', async () => {
    const w = await world(); await fill(w, CAMPAIGN.dailyCap - 5); const m = meta('pk', true, 'tumbler'); await settle(w, m);
    expect(m.campaignResult.paid).toBe(5); const m2 = meta('bobo', true, 'cap'); await settle(w, m2);
    expect(m2.campaignResult).toEqual({ won: true, paid: 0, firstClear: true, item: 'cap' }); expect((await ledger(w)).reduce((a: number, r: any) => a + r.points, 0)).toBe(CAMPAIGN.dailyCap);
  }, 60000);
  it('cap resets on the next Bangkok day', async () => {
    const w = await world(); await fill(w, CAMPAIGN.dailyCap); await w.db.query(`UPDATE economy_ledger SET created_at = now() - interval '30 hours' WHERE kind='story'`);
    const m = meta('pk'); await settle(w, m); expect(m.campaignResult.paid).toBe(HARD);
  }, 60000);
  it('settling twice pays once', async () => {
    const w = await world(), p0 = await pts(w), m = meta('pk'); await settle(w, m); await settle(w, m); expect(await pts(w)).toBe(p0 + HARD); expect(await ledger(w)).toHaveLength(1);
  }, 60000);
  it('two simultaneous wins cannot exceed the cap', async () => {
    const w = await world(); await fill(w, CAMPAIGN.dailyCap - 10); await Promise.all([settle(w, meta('pk')), settle(w, meta('bobo'))]);
    expect((await ledger(w)).reduce((a: number, r: any) => a + r.points, 0)).toBeLessThanOrEqual(CAMPAIGN.dailyCap);
  }, 60000);
  it('the ledger page shows Story Mode payouts', async () => {
    const w = await world(); await settle(w, meta('pk')); const l: any = await w.eco.ledger(w.key);
    expect(l.items.some((r: any) => r.kind === 'story' && r.points === HARD)).toBe(true);
  }, 60000);
});

describe('battle records (migration 080)', () => {
  it('logs a win and a loss per finished duel and serves them through Campaign.records', async () => {
    const w = await world(); const g = (winner: 0 | 1, turn: number): any => ({ winner, turn });
    await w.db.transaction((tx: any) => settleCampaign(tx, [w.id, null], g(1, 4), meta('pk')));
    await w.db.transaction((tx: any) => settleCampaign(tx, [w.id, null], g(0, 9), meta('pk', true, 'tumbler')));
    const r = await w.camp.records(w.key, 'follow-you');
    expect(r.perDuel).toEqual([expect.objectContaining({ duel_id: 'pk', wins: 1, losses: 1 })]);
    expect(r.recent.map((x: any) => [x.duel_id, x.won, x.turns])).toEqual([['pk', true, 9], ['pk', false, 4]]);
    await expect(w.camp.records(w.key, 'nope')).rejects.toThrow();
  }, 60000);
  it('a guest without a profile id logs nothing and settles as before', async () => {
    const w = await world(); const m = meta('pk');
    await w.db.transaction((tx: any) => settleCampaign(tx, [null, null], { winner: 0, turn: 5 } as any, m));
    expect(m.campaignResult.won).toBe(false); expect((await w.db.query(`SELECT count(*)::int n FROM campaign_duel_log`)).rows[0].n).toBe(0);
  }, 60000);
  it('down migration drops the log table', async () => {
    const w = await world(); await w.db.exec(readFileSync('db/migrations/080_campaign_duel_log.down.sql', 'utf8'));
    expect((await w.db.query(`SELECT to_regclass('public.campaign_duel_log') t`)).rows[0].t).toBeNull();
  }, 60000);
});
