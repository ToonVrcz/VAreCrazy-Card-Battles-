// Owner 2026-12-23: the host of a friendly room can add bots (easy / normal / hard / random). Bots count toward the start.
import { describe, it, expect } from 'vitest';
import { tournamentWorld, openTournament, type TWorld } from './helpers/tournament-world';
import { botWinsSeat0 } from '../src/server/tournament-flow';
import { mover } from '../src/engine/turn-timer';

const room = async (w: TWorld, size = 4) => (await w.tour.createFriendly(w.players[0].key, { name: 'บอท', size })).id;
const bots = async (w: TWorld, id: string) => (await w.tour.get(w.players[0].key, id)).players.filter(p => p.bot);
const host = (w: TWorld) => w.players[0].key;
async function startedWithThreeBots(w: TWorld) {
  const id = await room(w); await w.tour.checkIn(host(w), id, w.deck, []);
  await w.tour.addBot(host(w), id, { fill: true, level: 'normal' });
  await w.tour.hostStart(host(w), id);
  return id;
}
const stateOf = async (w: TWorld, code: string) => (await w.db.query<any>(`SELECT state, meta, status, profiles FROM play_rooms WHERE code=$1`, [code])).rows[0];

describe('adding bots', () => {
  it('adds a ready bot with the chosen level', async () => {
    const w = await tournamentWorld(1); const id = await room(w);
    await w.tour.addBot(host(w), id, { level: 'hard' });
    const [b] = await bots(w, id);
    expect(b).toMatchObject({ bot: 'hard', status: 'checked_in', host: false });
    expect(b.name).toMatch(/^🤖 /);
  }, 120_000);

  it('takes its deck from the story enemy library', async () => {
    const w = await tournamentWorld(1); const id = await room(w);
    await w.db.query(`DELETE FROM story_enemy_decks`);
    await w.db.query(`INSERT INTO story_enemy_decks(key,card_id,name,deck,evo,level,note) VALUES ('t-easy','TOON-015','t',$1::jsonb,'[]','easy','')`, [JSON.stringify(w.deck)]);
    await w.tour.addBot(host(w), id, { level: 'easy' });
    const d = (await w.db.query<any>(`SELECT deck FROM tournament_entries WHERE bot_level IS NOT NULL`)).rows[0].deck;
    expect(d).toEqual(w.deck);
  }, 120_000);

  it('random picks a real level, fill tops the room up, and a bot can be removed', async () => {
    const w = await tournamentWorld(1); const id = await room(w, 8);
    await w.tour.addBot(host(w), id, { level: 'random' });
    expect(['easy', 'normal', 'hard']).toContain((await bots(w, id))[0].bot);
    await w.tour.addBot(host(w), id, { fill: true, level: 'random' });
    const all = await bots(w, id);
    expect(all).toHaveLength(7);
    expect(new Set(all.map(b => b.name)).size).toBe(7);
    await w.tour.removeBot(host(w), id, all[0].name);
    expect(await bots(w, id)).toHaveLength(6);
  }, 120_000);

  it('is for the host of a friendly room only, before the start, while there is room', async () => {
    const w = await tournamentWorld(2); const id = await room(w);
    await w.tour.register(w.players[1].key, id);
    await expect(w.tour.addBot(w.players[1].key, id, { level: 'easy' })).rejects.toThrow('เจ้าของห้อง');
    await expect(w.tour.removeBot(host(w), id, 'P2')).rejects.toThrow('ไม่พบบอท');
    await expect(w.tour.addBot(host(w), id, { level: 'x' })).rejects.toThrow('ระดับ');
    await w.tour.addBot(host(w), id, { fill: true, level: 'easy' });
    await expect(w.tour.addBot(host(w), id, { level: 'easy' })).rejects.toThrow('เต็ม');
    const official = await openTournament(w, 8, 'checkin');
    await expect(w.tour.addBot(host(w), official, { level: 'easy' })).rejects.toThrow('เจ้าของห้อง');
  }, 120_000);

  it('bot accounts stay out of the Admin player list', async () => {
    const w = await tournamentWorld(1);
    expect((await w.eco.adminPlayers()).map((p: any) => p.name)).toEqual(['P1']);
  }, 120_000);
});

describe('playing with bots', () => {
  it('a higher level is more likely to win a bot-only match', () => {
    const rate = (a: any, b: any) => { let k = 0, wins = 0; for (let i = 0; i < 4; i++) { if (botWinsSeat0(a, b, n => k++ % n)) wins++; } return wins / 4; };
    expect(rate('hard', 'easy')).toBe(0.75);
    expect(rate('easy', 'hard')).toBe(0.25);
  });

  it('host + 3 bots: the bot-only match is decided at once, the host plays a bot that moves by itself', async () => {
    const w = await tournamentWorld(1); const id = await startedWithThreeBots(w);
    let d = await w.tour.get(host(w), id);
    const mine = d.matches.find(m => m.round === 1 && m.mine)!, other = d.matches.find(m => m.round === 1 && !m.mine)!;
    expect(other.status).toBe('done'); expect(other.winner).toMatch(/^🤖 /);
    expect(mine.status).toBe('prep');
    expect((await w.tour.ready(host(w), id)).started).toBe(true);
    const mm = await w.tour.myMatch(host(w), id);
    let row = await stateOf(w, mm.code!);
    expect(mover(row.state)).toBe(mm.seat);                       // whatever the bot had to do first is already done
    await w.rooms.act(mm.code!, mm.token!, row.state.pending ? { t: 'pass' } : { t: 'next' });
    for (let i = 0; i < 4; i++) { row = await stateOf(w, mm.code!); if (row.status !== 'playing') break; expect(mover(row.state)).toBe(mm.seat); await w.rooms.act(mm.code!, mm.token!, row.state.pending ? { t: 'pass' } : { t: 'next' }); }
  }, 120_000);

  it('the bot is ready again for game 2, and the tournament still finishes when the host is knocked out', async () => {
    const w = await tournamentWorld(1); const id = await startedWithThreeBots(w);
    for (let game = 0; game < 2; game++) {
      expect((await w.tour.ready(host(w), id)).started).toBe(true);
      const mm = await w.tour.myMatch(host(w), id);
      await w.rooms.leave(mm.code!, mm.token!);
    }
    const d = await w.tour.get(host(w), id);
    expect(d.tournament.status).toBe('finished');
    expect(d.tournament.champion).toMatch(/^🤖 /);
  }, 120_000);
});
