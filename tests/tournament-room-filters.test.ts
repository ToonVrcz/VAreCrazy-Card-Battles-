// Owner 2026-12-23 ("ทำทั้ง 2"): friendly rooms get card limits (max level, max Evolution cards, banned cards) and the card prize locks once somebody else is in.
import { describe, it, expect } from 'vitest';
import { tournamentWorld, type TWorld } from './helpers/tournament-world';

const host = (w: TWorld) => w.players[0];
const make = (w: TWorld, extra: Record<string, unknown> = {}) => w.tour.createFriendly(host(w).key, { name: 'กติกา', size: 4, ...extra });

describe('friendly room card limits', () => {
  it('saves the max level, the Evolution limit and the banned cards, and everybody sees them', async () => {
    const w = await tournamentWorld(2), ban = w.deck[0];
    const { id } = await make(w, { maxLevel: 15, maxEvoCards: 0, banned: [ban, ban] });
    expect((await w.tour.get(w.players[1].key, id)).tournament.settings.cardRules).toEqual({ maxLevel: 15, maxEvoCards: 0, banned: [ban] });
  }, 120_000);

  it('a deck with a banned card cannot check in', async () => {
    const w = await tournamentWorld(1), { id } = await make(w, { banned: [w.deck[0]] });
    await expect(w.tour.checkIn(host(w).key, id, w.deck, [])).rejects.toThrow('การ์ดต้องห้าม');
  }, 120_000);

  it('refuses unknown cards and more than 30 bans', async () => {
    const w = await tournamentWorld(1);
    await expect(make(w, { banned: ['NOPE-001'] })).rejects.toThrow('ไม่พบ');
    const ids = (await w.db.query<any>(`SELECT character_id id FROM cards ORDER BY 1 LIMIT 31`)).rows.map(r => r.id);
    await expect(make(w, { banned: ids })).rejects.toThrow('30');
  }, 120_000);

  it('bots never get a banned card', async () => {
    const w = await tournamentWorld(1);
    const ban = (await w.db.query<any>(`SELECT character_id id FROM cards WHERE card_type='spell' AND support IS NULL ORDER BY 1 LIMIT 5`)).rows.map(r => r.id as string);
    const { id } = await make(w, { banned: ban });
    await w.tour.addBot(host(w).key, id, { fill: true, level: 'random' });
    const decks = (await w.db.query<any>(`SELECT deck FROM tournament_entries WHERE tournament_id=$1 AND bot_level IS NOT NULL`, [id])).rows;
    expect(decks).toHaveLength(3);
    for (const d of decks) expect((d.deck as string[]).filter(c => ban.includes(c))).toEqual([]);
  }, 120_000);
});

describe('card prize lock', () => {
  const setup = async () => {
    const w = await tournamentWorld(2), { id } = await make(w);
    const [a, b] = (await w.db.query<any>(`SELECT character_id id FROM cards WHERE card_type='spell' AND support IS NULL ORDER BY 1`)).rows.map(r => r.id as string).filter(x => !w.deck.includes(x));
    for (const c of [a, b]) {
      await w.db.query(`UPDATE cards SET draw_tier='epic' WHERE character_id=$1`, [c]);
      await w.db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,1) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=1`, [host(w).id, c]);
    }
    const set = (cards: string[]) => w.tour.setPrizes(host(w).key, id, cards);
    const locked = async () => (await w.tour.get(host(w).key, id)).prizeLocked;
    return { w, id, a, b, set, locked };
  };

  it('once another player is in, the prize cannot be changed or taken back', async () => {
    const { w, id, a, b, set, locked } = await setup();
    await set([a]); await set([b]);                      // alone in the room: free to change
    expect(await locked()).toBe(false);
    await w.tour.register(w.players[1].key, id);
    expect(await locked()).toBe(true);
    await expect(set([])).rejects.toThrow('ล็อก');
    await expect(set([a, b])).rejects.toThrow('ล็อก');
    await w.tour.hostCancel(host(w).key, id);            // cancelling the whole room still returns the card
    expect((await w.db.query<any>(`SELECT qty FROM player_cards WHERE player_id=$1 AND card_id=$2`, [host(w).id, b])).rows[0].qty).toBe(1);
  }, 120_000);

  it('a first prize may still be added with players inside, and it is locked at once; it unlocks if they all leave', async () => {
    const { w, id, a, set, locked } = await setup();
    await w.tour.register(w.players[1].key, id);
    await set([a]);
    await expect(set([])).rejects.toThrow('ล็อก');
    await w.tour.withdraw(w.players[1].key, id);
    expect(await locked()).toBe(false);
    await set([]);
  }, 120_000);
});
