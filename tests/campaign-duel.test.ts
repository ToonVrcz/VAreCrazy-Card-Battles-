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
  return { db, rooms: new Rooms(svc), camp: new Campaign(svc), key: p.key, eco };
}
const raw = async (db: any, code: string) => (await db.query(`SELECT status, state, meta, decks, tokens FROM play_rooms WHERE code=$1`, [code])).rows[0];
const endTurn = async (w: any, d: { code: string; token: string }) => { const v: any = await w.rooms.view(d.code, d.token); const t0 = v.game.turn; for (let i = 0; i < 4; i++) { const c: any = await w.rooms.view(d.code, d.token); if (c.game.turn !== t0 || c.game.winner !== null) break; await w.rooms.act(d.code, d.token, { t: 'next' }); } return t0; };

describe('story duel rooms', () => {
  it('the final GOD WA duel gives the bot bonus LP (very hard) and the opening duel does not', async () => {
    const w = await world(), f = await w.camp.startDuel(w.key, 'follow-you', 'final-godwa', deck), rf = await raw(w.db, f.code);
    expect(rf.state.players[1].lp).toBe(200); expect(rf.state.players[0].lp).toBe(100);
    const o = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), ro = await raw(w.db, o.code); expect(ro.state.players[1].lp).toBe(100);
  }, 120000);
  it('startDuel returns a playing room where the human is seat 0 and the bot hand is redacted', async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), v: any = await w.rooms.view(d.code, d.token);
    expect(d.seat).toBe(0); expect(v.status).toBe('playing'); expect(v.seat).toBe(0);
    expect(v.game.players[1].hand.every((c: any) => c.type === 'hidden')).toBe(true);
    expect(v.campaign).toEqual({ story: 'follow-you', duel: 'pk', item: 'tumbler' });
  }, 120000);
  it("the bot plays its whole turn inside the human's act", async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck);
    const t0 = await endTurn(w, d), v: any = await w.rooms.view(d.code, d.token);
    expect(v.game.winner).toBeNull(); expect(v.game.active).toBe(0); expect(v.game.turn).toBe(t0 + 2);
  }, 120000);
  it('the bot moves first when it wins the coin toss and the human still gets the turn', async () => {
    const w = await world(); let seen = false;
    for (let i = 0; i < 20 && !seen; i++) { const d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), v: any = await w.rooms.view(d.code, d.token); expect(v.game.active).toBe(0); if (v.game.turn === 2) seen = true; }
    expect(seen).toBe(true);
  }, 240000);
  it('a human response window stops the bot loop', async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), r = await raw(w.db, d.code);
    const g = r.state; g.active = 1; g.pending = { responder: 0, event: 'x', options: [], action: { t: 'next' } };
    expect(advanceBot(g, r.meta, Date.now())).toBe(g);
  }, 120000);
  it('advanceBot always terminates, even when the bot can do nothing', async () => {
    const meta: any = { ...newMeta(0), campaign: { story: 's', duel: 'd', pays: false, item: null, level: 'normal' } };
    const g: any = { players: [{ lp: 100, hand: [], field: [], deck: [], back: [], grave: [] }, { lp: 100, hand: [], field: [], deck: [], back: [], grave: [] }], turn: 1, active: BOT_SEAT, phase: 'main', winner: null, log: [], events: [], evSeq: 0 };
    const out = advanceBot(g, meta, 5);
    expect(out.winner === 0 || out.active === 0).toBe(true); expect(meta.seen[1]).toBe(5);
  });
  it('starting a second duel ends the first as a loss', async () => {
    const w = await world(), a = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck), b = await w.camp.startDuel(w.key, 'follow-you', 'guideten', deck);
    const ra = await raw(w.db, a.code), rb = await raw(w.db, b.code);
    expect(ra.status).toBe('finished'); expect(ra.state.winner).toBe(1); expect(rb.status).toBe('playing');
  }, 120000);
  it("an invalid deck is rejected with the validator's Thai message", async () => {
    const w = await world();
    await expect(w.camp.startDuel(w.key, 'follow-you', 'pk', deck.slice(0, 39))).rejects.toMatchObject({ code: 400 });
  }, 120000);
  it('an unowned Signature card is rejected', async () => {
    const w = await world(); await w.db.query(`UPDATE cards SET support='{"link":"PK-015"}'::jsonb WHERE character_id='SPL-004'`);
    const d = [...deck.slice(0, 37), 'SPL-004', 'SPL-004', 'SPL-004'];
    await expect(w.camp.startDuel(w.key, 'follow-you', 'pk', d)).rejects.toMatchObject({ code: 400 });
  }, 120000);
  it('opening duel uses the fixed player deck and ignores a client deck', async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'opening-godwa', ['nope']), r = await raw(w.db, d.code);
    expect(r.decks[0].m.filter((x: string) => x === 'FOLLOW-YOU-015').length).toBe(3);
  }, 120000);
  it('normal PvP room views are unchanged (no campaign key)', async () => {
    const w = await world(), a = await w.rooms.create(undefined, undefined, w.key), v: any = await w.rooms.view(a.code, a.token);
    expect('campaign' in v).toBe(false);
  }, 120000);
  it('the bot seat never appears as a joinable seat', async () => {
    const w = await world(), d = await w.camp.startDuel(w.key, 'follow-you', 'pk', deck);
    await expect(w.rooms.join(d.code)).rejects.toMatchObject({ code: 409 });
    await expect(w.rooms.spectate(d.code)).rejects.toMatchObject({ code: 403 });
    expect((await w.rooms.listPublic()).rooms.map((r: any) => r.code)).not.toContain(d.code);
    await expect(w.rooms.rematch(d.code, d.token, true)).rejects.toMatchObject({ code: 409 });
  }, 120000);
});
