import { describe, it, expect } from 'vitest';
import { tournamentWorld, openTournament } from './helpers/tournament-world';

describe('tournament registration and check-in', () => {
  it('register adds an entry; a second register is 409', async () => {
    const w = await tournamentWorld(2), id = await openTournament(w, 4);
    await w.tour.register(w.players[0].key, id);
    await expect(w.tour.register(w.players[0].key, id)).rejects.toMatchObject({ code: 409 });
    expect((await w.db.query<any>(`SELECT status FROM tournament_entries WHERE tournament_id=$1`, [id])).rows).toEqual([{ status: 'registered' }]);
  });
  it('register is refused in draft and when full', async () => {
    const w = await tournamentWorld(5);
    const { id: draft } = await w.ta.create(w.admin, { name: 'D', size: 4 });
    await expect(w.tour.register(w.players[0].key, draft)).rejects.toMatchObject({ code: 404 });
    const id = await openTournament(w, 4);
    for (const p of w.players.slice(0, 4)) await w.tour.register(p.key, id);
    await expect(w.tour.register(w.players[4].key, id)).rejects.toThrow('เต็ม');
  });
  it('unknown profile key is 401', async () => {
    const w = await tournamentWorld(0), id = await openTournament(w, 4);
    await expect(w.tour.register('nope', id)).rejects.toMatchObject({ code: 401 });
  });
  it('withdraw removes the entry before the start and frees the seat', async () => {
    const w = await tournamentWorld(5), id = await openTournament(w, 4);
    for (const p of w.players.slice(0, 4)) await w.tour.register(p.key, id);
    await w.tour.withdraw(w.players[0].key, id);
    await w.tour.register(w.players[4].key, id);
    expect((await w.db.query<any>(`SELECT count(*)::int c FROM tournament_entries WHERE tournament_id=$1`, [id])).rows[0].c).toBe(4);
  });
  it('checkIn stores decks and marks checked_in', async () => {
    const w = await tournamentWorld(1), id = await openTournament(w, 4, 'checkin'), p = w.players[0];
    await w.tour.register(p.key, id);
    await w.tour.checkIn(p.key, id, w.deck, [w.evo40[0]]);
    const e = (await w.db.query<any>(`SELECT status, deck, evo, checked_in_at FROM tournament_entries WHERE player_id=$1`, [p.id])).rows[0];
    expect(e.status).toBe('checked_in'); expect(e.deck).toEqual(w.deck); expect(e.evo).toEqual([w.evo40[0]]); expect(e.checked_in_at).not.toBeNull();
  });
  it('checkIn rejects a Lv.70 evo card with the card name in the message', async () => {
    const w = await tournamentWorld(1), id = await openTournament(w, 4, 'checkin'), p = w.players[0];
    await w.tour.register(p.key, id);
    const f = w.pool.get(w.evo70[0])!;
    await expect(w.tour.checkIn(p.key, id, w.deck, [f.id])).rejects.toThrow(f.name);
    expect((await w.db.query<any>(`SELECT status FROM tournament_entries WHERE player_id=$1`, [p.id])).rows[0].status).toBe('registered');
  });
  it('checkIn rejects a banned card, and accepts Lv.70 when the admin allows it', async () => {
    const w = await tournamentWorld(1), p = w.players[0];
    const a = await openTournament(w, 4, 'checkin', { cardRules: { banned: [w.deck[0]] } });
    await w.tour.register(p.key, a);
    await expect(w.tour.checkIn(p.key, a, w.deck, [])).rejects.toThrow(w.pool.get(w.deck[0])!.name);
    const b = await openTournament(w, 4, 'checkin', { cardRules: { maxLevel: 70 } });
    await w.tour.register(p.key, b);
    await w.tour.checkIn(p.key, b, w.deck, [w.evo70[0]]);
  });
  it('checkIn with an empty evo deck keeps the evo deck empty', async () => {
    const w = await tournamentWorld(1), id = await openTournament(w, 4, 'checkin'), p = w.players[0];
    await w.tour.register(p.key, id);
    await w.tour.checkIn(p.key, id, w.deck, []);
    expect((await w.db.query<any>(`SELECT evo FROM tournament_entries WHERE player_id=$1`, [p.id])).rows[0].evo).toEqual([]);
  });
  it('checkIn needs a deck (no server-picked deck) and is refused outside the check-in stage', async () => {
    const w = await tournamentWorld(1), id = await openTournament(w, 4), p = w.players[0];
    await w.tour.register(p.key, id);
    await expect(w.tour.checkIn(p.key, id, w.deck, [])).rejects.toMatchObject({ code: 409 });
    await w.ta.open(w.admin, id, 'checkin');
    await expect(w.tour.checkIn(p.key, id, undefined, [])).rejects.toMatchObject({ code: 400 });
  });
  it('checkIn needs an owned evo form', async () => {
    const w = await tournamentWorld(1), id = await openTournament(w, 4, 'checkin'), p = w.players[0];
    await w.db.query(`DELETE FROM player_cards WHERE player_id=$1`, [p.id]);
    await w.tour.register(p.key, id);
    await expect(w.tour.checkIn(p.key, id, w.deck, [w.evo40[0]])).rejects.toThrow();
  });
  it('setDeck while checked in replaces the saved deck and validates it', async () => {
    const w = await tournamentWorld(1), id = await openTournament(w, 4, 'checkin'), p = w.players[0];
    await w.tour.register(p.key, id); await w.tour.checkIn(p.key, id, w.deck, []);
    await w.tour.setDeck(p.key, id, w.deck, [w.evo40[0]]);
    expect((await w.db.query<any>(`SELECT evo FROM tournament_entries WHERE player_id=$1`, [p.id])).rows[0].evo).toEqual([w.evo40[0]]);
    await expect(w.tour.setDeck(p.key, id, w.deck, [w.evo70[0]])).rejects.toMatchObject({ code: 400 });
  });
  it('list hides drafts and marks my entry', async () => {
    const w = await tournamentWorld(2);
    await w.ta.create(w.admin, { name: 'Hidden', size: 4 });
    const id = await openTournament(w, 8);
    await w.tour.register(w.players[0].key, id);
    const mine = (await w.tour.list(w.players[0].key)).tournaments, other = (await w.tour.list(w.players[1].key)).tournaments;
    expect(mine.map(t => t.name)).toEqual(['Cup']); expect(mine[0].mine).toBe('registered'); expect(mine[0].entries).toBe(1);
    expect(other[0].mine).toBeNull();
    expect((await w.tour.list()).tournaments[0].mine).toBeNull();
  });
});
