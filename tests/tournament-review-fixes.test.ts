import { describe, it, expect, beforeAll } from 'vitest';
import { tournamentWorld, openTournament, checkInAll, type TWorld } from './helpers/tournament-world';

let w: TWorld;
beforeAll(async () => { w = await tournamentWorld(8); }, 120_000);
const keyOf = (pid: string) => w.players.find(p => p.id === pid)!.key;
const q = async (sql: string, a: unknown[] = []) => (await w.db.query<any>(sql, a)).rows;
const matches = (id: string) => q(`SELECT * FROM tournament_matches WHERE tournament_id=$1 ORDER BY round, slot`, [id]);
const mrow = async (mid: string) => (await q(`SELECT * FROM tournament_matches WHERE id=$1`, [mid]))[0];
async function started(size: number, n: number, cfg: any = {}) { const id = await openTournament(w, size, 'checkin', cfg); await checkInAll(w, id, n); await w.ta.start(w.admin, id, {}); return id; }
const bothReady = async (id: string, m: any) => { await w.tour.ready(keyOf(m.p0), id); await w.tour.ready(keyOf(m.p1), id); };
async function finishGame(mid: string, winnerSeat: 0 | 1) { const m = await mrow(mid), r = (await q(`SELECT tokens FROM play_rooms WHERE code=$1`, [m.room_code]))[0]; await w.rooms.leave(m.room_code, r.tokens[1 - winnerSeat]); }
const breakDeck = (id: string, pid: string) => w.db.query(`UPDATE tournament_entries SET deck=$3::jsonb WHERE tournament_id=$1 AND player_id=$2`, [id, pid, JSON.stringify(['no-such-card'])]);

describe('final review fixes', () => {
  it('a deck that became illegal between Bo3 games loses that game and blocks nobody (zero between-game window)', async () => {
    const id = await started(4, 4, { betweenGameSeconds: 0 }); const [a, b] = await matches(id);
    await bothReady(id, a); await finishGame(a.id, 0);                       // game 1: p0 wins, game 2 is queued (ready both)
    await breakDeck(id, a.p1);
    await expect(w.tour.get(keyOf(b.p0), id)).resolves.toBeTruthy();          // another player's page still loads
    expect(await mrow(a.id)).toMatchObject({ status: 'done', winner_player_id: a.p0, wins: [2, 0] });
  });
  it('an opponent with an illegal deck cannot win by walkover just by pressing Ready first', async () => {
    const id = await started(6, 6); const m = (await matches(id))[0];
    await w.tour.ready(keyOf(m.p0), id);
    await breakDeck(id, m.p0);
    await expect(w.tour.ready(keyOf(m.p1), id)).resolves.toBeTruthy();
    expect(await mrow(m.id)).toMatchObject({ status: 'done', winner_player_id: m.p1 });
  });
  it('friendly rooms nobody started expire, so the open-room cap cannot fill with abandoned rooms', async () => {
    const { id } = await w.tour.createFriendly(w.players[7].key, { name: 'ทิ้งไว้', size: 4 });
    await w.db.query(`UPDATE tournaments SET created_at = now() - interval '7 hours' WHERE id=$1`, [id]);
    expect((await w.tour.list(w.players[0].key)).tournaments.some(t => t.id === id)).toBe(false);
    expect((await q(`SELECT status FROM tournaments WHERE id=$1`, [id]))[0].status).toBe('cancelled');
    await expect(w.tour.createFriendly(w.players[7].key, { name: 'ห้องใหม่', size: 4 })).resolves.toHaveProperty('id');
  });
});
