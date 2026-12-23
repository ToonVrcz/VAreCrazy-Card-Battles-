// Owner 2026-12-23: the host of a friendly room can put up own cards (Epic or higher, not bought with Coin) as the champion's prize.
import { describe, it, expect } from 'vitest';
import { tournamentWorld, openTournament, type TWorld } from './helpers/tournament-world';
import { completeMatch } from '../src/server/tournament-flow';

const host = (w: TWorld) => w.players[0];
const room = async (w: TWorld) => (await w.tour.createFriendly(host(w).key, { name: 'รางวัล', size: 8 })).id;
/** Plain spells outside the test deck, made Epic. */
async function epics(w: TWorld, n = 4) {
  const ids = (await w.db.query<any>(`SELECT character_id id FROM cards WHERE card_type='spell' AND support IS NULL ORDER BY character_id`)).rows.map(r => r.id as string).filter(x => !w.deck.includes(x)).slice(0, n);
  expect(ids).toHaveLength(n);
  for (const id of ids) await w.db.query(`UPDATE cards SET draw_tier='epic' WHERE character_id=$1`, [id]);
  return ids;
}
const give = (w: TWorld, i: number, card: string, qty: number) => w.db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,$3) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=$3`, [w.players[i].id, card, qty]);
const qty = async (w: TWorld, i: number, card: string) => (await w.db.query<any>(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [w.players[i].id, card])).rows[0]?.qty ?? 0;
const ledger = (w: TWorld, i: number, kind: string, card: string, points = 0, vrcoin = 0) => w.db.query(`INSERT INTO economy_ledger(player_id,kind,points,vrcoin,ref) VALUES ($1,$2,$3,$4,$5)`, [w.players[i].id, kind, points, vrcoin, card]);
const eligible = async (w: TWorld, id: string) => Object.fromEntries((await w.tour.prizeCards(host(w).key, id)).cards.map(c => [c.id, c.count]));
const set = (w: TWorld, id: string, cards: string[], i = 0) => w.tour.setPrizes(w.players[i].key, id, cards);
async function startWithFour(w: TWorld, id: string) {
  await w.tour.checkIn(host(w).key, id, w.deck, []);
  for (const p of w.players.slice(1, 4)) { await w.tour.register(p.key, id); await w.tour.checkIn(p.key, id, w.deck, []); }
  await w.tour.hostStart(host(w).key, id);
}
/** Plays the bracket out so that player `champ` wins. */
async function win(w: TWorld, id: string, champ: number) {
  const pid = w.players[champ].id;
  for (let i = 0; i < 6; i++) {
    const m = (await w.db.query<any>(`SELECT id, p0, p1 FROM tournament_matches WHERE tournament_id=$1 AND status<>'done' ORDER BY round, slot LIMIT 1`, [id])).rows[0];
    if (!m) return;
    await w.db.transaction(async (tx: any) => completeMatch(tx, m.id, m.p1 === pid ? m.p1 : m.p0, 'admin'));
  }
}

describe('which cards can be a prize', () => {
  it('only Epic or higher, and never copies bought with Coin', async () => {
    const w = await tournamentWorld(1); const id = await room(w); const [a, b, c, d] = await epics(w);
    await w.db.query(`UPDATE cards SET draw_tier='rare' WHERE character_id=$1`, [d]);
    await give(w, 0, a, 2);
    await give(w, 0, b, 2); await ledger(w, 0, 'pack_card', b);            // one of the two came from a Coin pack
    await give(w, 0, c, 1); await ledger(w, 0, 'buy', c, 0, -100);         // bought with Coin
    await give(w, 0, d, 2);
    const e = await eligible(w, id);
    expect(e[a]).toBe(2); expect(e[b]).toBe(1); expect(e[c]).toBeUndefined(); expect(e[d]).toBeUndefined();
  }, 120_000);

  it('a duplicate refunded from a Coin pack and a Point pull do not count as Coin copies', async () => {
    const w = await tournamentWorld(1); const id = await room(w); const [a] = await epics(w, 1);
    await give(w, 0, a, 2);
    await ledger(w, 0, 'pack_card', a); await ledger(w, 0, 'draw_refund', a, 80);
    await ledger(w, 0, 'pack_card', a, -200);
    expect((await eligible(w, id))[a]).toBe(2);
  }, 120_000);
});

describe('putting cards up', () => {
  it('takes them from the host, shows them to everyone, and gives them back when changed or cancelled', async () => {
    const w = await tournamentWorld(2); const id = await room(w); const [a, b] = await epics(w, 2);
    await give(w, 0, a, 2); await give(w, 0, b, 1);
    await set(w, id, [a, a, b]);
    expect([await qty(w, 0, a), await qty(w, 0, b)]).toEqual([0, 0]);
    expect((await w.tour.get(w.players[1].key, id)).cardPrizes.map(p => p.id).sort()).toEqual([a, a, b].sort());
    await set(w, id, [b]);
    expect([await qty(w, 0, a), await qty(w, 0, b)]).toEqual([2, 0]);
    await w.tour.hostCancel(host(w).key, id);
    expect(await qty(w, 0, b)).toBe(1);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM economy_ledger WHERE kind IN ('prize_escrow','prize_return') AND player_id=$1`, [host(w).id])).rows[0].c).toBeGreaterThan(0);
  }, 120_000);

  it('returns them when an abandoned room expires or an admin cancels it', async () => {
    const w = await tournamentWorld(2); const [a] = await epics(w, 1);
    await give(w, 0, a, 1);
    let id = await room(w); await set(w, id, [a]);
    await w.db.query(`UPDATE tournaments SET created_at = now() - interval '7 hours' WHERE id=$1`, [id]);
    await w.tour.list(host(w).key);
    expect(await qty(w, 0, a)).toBe(1);
    id = await room(w); await set(w, id, [a]);
    await w.ta.cancel(w.admin, id);
    expect(await qty(w, 0, a)).toBe(1);
  }, 120_000);

  it('refuses other players, official events, more than 3, cards not eligible, bots, and a card the host is playing', async () => {
    const w = await tournamentWorld(2); const id = await room(w); const [a, b] = await epics(w, 2);
    await give(w, 0, a, 2); await give(w, 0, b, 2); await give(w, 1, a, 2);
    await w.tour.register(w.players[1].key, id);
    await expect(set(w, id, [a], 1)).rejects.toThrow('เจ้าของห้อง');
    await expect(set(w, await openTournament(w, 8, 'checkin'), [a])).rejects.toThrow('เจ้าของห้อง');
    await expect(set(w, id, [a, a, b, b])).rejects.toThrow('ไม่เกิน 3');
    await expect(set(w, id, [a, a, a])).rejects.toThrow('ใช้เป็นรางวัลไม่ได้');
    await set(w, id, [a]);
    await expect(w.tour.addBot(host(w).key, id, { level: 'easy' })).rejects.toThrow('ห้องที่มีรางวัล');
    await w.tour.withdraw(w.players[1].key, id);   // the prize is locked while another player is inside (owner 2026-12-23)
    await set(w, id, []);
    await w.tour.addBot(host(w).key, id, { level: 'easy' });
    await expect(set(w, id, [a])).rejects.toThrow('บอท');
    // a deck playing two copies of a character needs one owned copy; putting that copy up would break the deck
    const other = await tournamentWorld(1); const r = await room(other);
    const card = other.deck[0], mine = [...other.deck.slice(0, 39), card];
    await other.db.query(`UPDATE cards SET draw_tier='epic' WHERE character_id=$1`, [card]);
    await give(other, 0, card, 1);
    await other.tour.checkIn(host(other).key, r, mine, []);
    await expect(set(other, r, [card])).rejects.toThrow('เด็ค');
    expect(await qty(other, 0, card)).toBe(1);
  }, 180_000);
});

describe('the champion', () => {
  it('receives the cards, and cannot put a won card up again', async () => {
    const w = await tournamentWorld(4); const id = await room(w); const [a] = await epics(w, 1);
    await give(w, 0, a, 1);
    await set(w, id, [a]); await startWithFour(w, id); await win(w, id, 2);
    expect([await qty(w, 0, a), await qty(w, 2, a)]).toEqual([0, 1]);
    expect((await w.tour.get(w.players[2].key, id)).cardPrizes[0].status).toBe('awarded');
    const own = (await w.tour.createFriendly(w.players[2].key, { name: 'ต่อ', size: 4 })).id;
    expect((await w.tour.prizeCards(w.players[2].key, own)).cards).toEqual([]);
  }, 180_000);

  it('at the copy cap, or the host winning, sends the card back to the host', async () => {
    const w = await tournamentWorld(4); const [a] = await epics(w, 1);
    await give(w, 0, a, 1); await give(w, 1, a, 2);
    let id = await room(w); await set(w, id, [a]); await startWithFour(w, id); await win(w, id, 1);
    expect([await qty(w, 0, a), await qty(w, 1, a)]).toEqual([1, 2]);
    id = await room(w); await set(w, id, [a]); await startWithFour(w, id); await win(w, id, 0);
    expect(await qty(w, 0, a)).toBe(1);
    expect((await w.tour.get(host(w).key, id)).cardPrizes[0].status).toBe('returned');
  }, 180_000);
});
