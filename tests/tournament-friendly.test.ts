import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, type TWorld } from './helpers/tournament-world';
import { payPrizes } from '../src/server/tournament-prizes';

let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(6); }, 120_000);
const K = (i: number) => w.players[i].key;
const row = async (id: string) => (await w.db.query<any>(`SELECT * FROM tournaments WHERE id=$1`, [id])).rows[0];

describe('friendly tournament rooms (player-created, no prizes)', () => {
  it('createFriendly opens a waiting room with the host already in, kind friendly, zero prizes', async () => {
    const { id } = await w.tour.createFriendly(K(0), { name: 'ห้องเพื่อน', size: 4 });
    const t = await row(id);
    expect(t).toMatchObject({ kind: 'friendly', status: 'checkin', size: 4, host_player_id: w.players[0].id });
    expect(t.config.prizes.first).toEqual({ points: 0, coin: 0 });
    expect((await w.db.query<any>(`SELECT player_id FROM tournament_entries WHERE tournament_id=$1`, [id])).rows).toEqual([{ player_id: w.players[0].id }]);
    await w.tour.hostCancel(K(0), id);
  });
  it('rejects bad sizes, empty names and a second open room by the same host', async () => {
    await expect(w.tour.createFriendly(K(1), { name: 'x', size: 5 })).rejects.toMatchObject({ code: 422 });
    await expect(w.tour.createFriendly(K(1), { name: '  ', size: 4 })).rejects.toMatchObject({ code: 422 });
    const { id } = await w.tour.createFriendly(K(1), { name: 'A', size: 4 });
    await expect(w.tour.createFriendly(K(1), { name: 'B', size: 4 })).rejects.toMatchObject({ code: 409 });
    await w.tour.hostCancel(K(1), id);
  });
  it('only the host starts, and only when the room is full and everybody pressed ready', async () => {
    const { id } = await w.tour.createFriendly(K(2), { name: 'เต็มก่อนเริ่ม', size: 4 });
    await w.tour.checkIn(K(2), id, w.deck, []);
    await expect(w.tour.hostStart(K(2), id)).rejects.toMatchObject({ code: 409 });          // 1/4
    for (const i of [3, 4, 5]) await w.tour.register(K(i), id);
    await expect(w.tour.hostStart(K(2), id)).rejects.toMatchObject({ code: 409 });          // full but nobody else ready
    for (const i of [3, 4]) await w.tour.checkIn(K(i), id, w.deck, []);
    await expect(w.tour.hostStart(K(2), id)).rejects.toMatchObject({ code: 409 });          // 3/4 ready
    await w.tour.checkIn(K(5), id, w.deck, []);
    await expect(w.tour.hostStart(K(3), id)).rejects.toMatchObject({ code: 403 });          // not the host
    expect(await w.tour.hostStart(K(2), id)).toMatchObject({ players: 4, rounds: 2 });
    expect((await row(id)).status).toBe('running');
    expect((await w.db.query<any>(`SELECT 1 FROM tournament_matches WHERE tournament_id=$1`, [id])).rows.length).toBe(2);
    await expect(w.tour.hostStart(K(2), id)).rejects.toMatchObject({ code: 409 });          // already running
  });
  it('the host cannot withdraw (must cancel); only the host cancels; players can leave', async () => {
    const { id } = await w.tour.createFriendly(K(0), { name: 'ยกเลิก', size: 4 });
    await w.tour.register(K(1), id);
    await expect(w.tour.withdraw(K(0), id)).rejects.toMatchObject({ code: 409 });
    await expect(w.tour.hostCancel(K(1), id)).rejects.toMatchObject({ code: 403 });
    await w.tour.withdraw(K(1), id);
    await w.tour.hostCancel(K(0), id);
    expect((await row(id)).status).toBe('cancelled');
  });
  it('a finished friendly room pays nothing and leaves no trophy', async () => {
    const { id } = await w.tour.createFriendly(K(0), { name: 'ไม่มีรางวัล', size: 4 });
    const before = (await w.db.query<any>(`SELECT points FROM players WHERE id=$1`, [w.players[0].id])).rows[0].points;
    await w.db.query(`UPDATE tournaments SET status='finished', champion_player_id=$2 WHERE id=$1`, [id, w.players[0].id]);
    await w.db.transaction((tx: any) => payPrizes(tx, id));
    expect((await w.db.query<any>(`SELECT 1 FROM tournament_prizes WHERE tournament_id=$1`, [id])).rows.length).toBe(0);
    expect((await w.db.query<any>(`SELECT points FROM players WHERE id=$1`, [w.players[0].id])).rows[0].points).toBe(before);
    expect(((await w.eco.me(K(0))).trophies as any[]).some(t => t.tournamentId === id)).toBe(false);
  });
  it('list and get tell friendly from official and who the host is', async () => {
    const { id } = await w.tour.createFriendly(K(4), { name: 'ลิสต์', size: 6 });
    const l = (await w.tour.list(K(4))).tournaments.find(t => t.id === id)!;
    expect(l).toMatchObject({ kind: 'friendly', isHost: true, hostName: 'P5' });
    const g = await w.tour.get(K(0), id);
    expect(g.tournament).toMatchObject({ kind: 'friendly', isHost: false, hostName: 'P5' });
    expect((await w.tour.get(K(4), id)).tournament.isHost).toBe(true);
    await w.tour.hostCancel(K(4), id);
  });
});

describe('Ranking hall of fame', () => {
  it('lists finished official tournaments with place 1-3 and the season name; friendly rooms never appear', async () => {
    const { id } = await w.ta.create(w.admin, { name: 'VAreCrazy Cup', size: 4, season: 'Season 1', config: {} });
    await w.db.query(`UPDATE tournaments SET status='finished', champion_player_id=$2, finished_at=now() WHERE id=$1`, [id, w.players[0].id]);
    for (const [i, place] of [[0, null], [1, 2], [2, 3], [3, 3]] as const) await w.db.query(`INSERT INTO tournament_entries(tournament_id,player_id,status,final_place) VALUES ($1,$2,$3,$4)`, [id, w.players[i].id, i === 0 ? 'winner' : 'eliminated', place]);
    const fr = await w.tour.createFriendly(K(5), { name: 'ไม่โชว์', size: 4 });
    await w.db.query(`UPDATE tournaments SET status='finished', champion_player_id=$2 WHERE id=$1`, [fr.id, w.players[5].id]);
    const h = await w.tour.hall();
    const s = h.seasons.find(x => x.id === id)!;
    expect(s).toMatchObject({ name: 'VAreCrazy Cup', season: 'Season 1' });
    expect(s.podium.map(p => [p.place, p.name])).toEqual([[1, 'P1'], [2, 'P2'], [3, 'P3'], [3, 'P4']]);
    expect(h.seasons.some(x => x.id === fr.id)).toBe(false);
  });
});
