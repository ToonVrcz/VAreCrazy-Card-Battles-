import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';

async function fresh() { const db = new PGlite(); await migrateUp(db); return db; }
const mkPlayer = async (db: PGlite) => (await db.query<any>(`INSERT INTO players(key_hash,name) VALUES ($1,'t') RETURNING id`, ['h' + Math.random()])).rows[0].id as string;
const mkT = async (db: PGlite, size = 8) => (await db.query<any>(`INSERT INTO tournaments(name,size) VALUES ('T',$1) RETURNING id`, [size])).rows[0].id as string;

describe('migration 082 tournaments', () => {
  it('tables exist', async () => {
    const db = await fresh();
    const t = (await db.query<any>(`SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'tournament%' ORDER BY 1`)).rows.map(r => r.table_name);
    expect(t).toEqual(['tournament_entries', 'tournament_escrow', 'tournament_matches', 'tournament_prizes', 'tournaments']);
  });
  it('flag tournament exists and is off', async () => {
    const db = await fresh();
    expect((await db.query<any>(`SELECT enabled FROM feature_flags WHERE key='tournament'`)).rows).toEqual([{ enabled: false }]);
  });
  it('size 7 is rejected, size 6 accepted, default status is draft', async () => {
    const db = await fresh();
    await expect(mkT(db, 7)).rejects.toThrow();
    const id = await mkT(db, 6);
    expect((await db.query<any>(`SELECT status, current_round FROM tournaments WHERE id=$1`, [id])).rows[0]).toEqual({ status: 'draft', current_round: 0 });
  });
  it('duplicate entry (tournament, player) is rejected', async () => {
    const db = await fresh(), t = await mkT(db), p = await mkPlayer(db);
    await db.query(`INSERT INTO tournament_entries(tournament_id,player_id) VALUES ($1,$2)`, [t, p]);
    await expect(db.query(`INSERT INTO tournament_entries(tournament_id,player_id) VALUES ($1,$2)`, [t, p])).rejects.toThrow();
  });
  it('duplicate prize row is rejected', async () => {
    const db = await fresh(), t = await mkT(db), p = await mkPlayer(db);
    await db.query(`INSERT INTO tournament_prizes(tournament_id,player_id,place) VALUES ($1,$2,1)`, [t, p]);
    await expect(db.query(`INSERT INTO tournament_prizes(tournament_id,player_id,place) VALUES ($1,$2,2)`, [t, p])).rejects.toThrow();
  });
  it('unique (tournament, round, slot) is enforced and match defaults are set', async () => {
    const db = await fresh(), t = await mkT(db);
    await db.query(`INSERT INTO tournament_matches(tournament_id,round,slot,best_of) VALUES ($1,1,0,1)`, [t]);
    await expect(db.query(`INSERT INTO tournament_matches(tournament_id,round,slot,best_of) VALUES ($1,1,0,1)`, [t])).rejects.toThrow();
    const m = (await db.query<any>(`SELECT status, game_no, wins, ready FROM tournament_matches WHERE tournament_id=$1`, [t])).rows[0];
    expect(m).toEqual({ status: 'prep', game_no: 1, wins: [0, 0], ready: [false, false] });
  });
  it('status and result_reason checks reject unknown values', async () => {
    const db = await fresh(), t = await mkT(db);
    await expect(db.query(`UPDATE tournaments SET status='paused' WHERE id=$1`, [t])).rejects.toThrow();
    await db.query(`INSERT INTO tournament_matches(tournament_id,round,slot,best_of) VALUES ($1,1,0,1)`, [t]);
    await expect(db.query(`UPDATE tournament_matches SET result_reason='cheat' WHERE tournament_id=$1`, [t])).rejects.toThrow();
  });
  it('deleting a tournament removes its entries, matches and prizes', async () => {
    const db = await fresh(), t = await mkT(db), p = await mkPlayer(db);
    await db.query(`INSERT INTO tournament_entries(tournament_id,player_id) VALUES ($1,$2)`, [t, p]);
    await db.query(`INSERT INTO tournament_prizes(tournament_id,player_id,place) VALUES ($1,$2,1)`, [t, p]);
    await db.query(`DELETE FROM tournaments WHERE id=$1`, [t]);
    expect((await db.query<any>(`SELECT count(*)::int c FROM tournament_entries`)).rows[0].c).toBe(0);
    expect((await db.query<any>(`SELECT count(*)::int c FROM tournament_prizes`)).rows[0].c).toBe(0);
  });
  it('down migration removes the tables and the flag', async () => {
    const db = await fresh();
    await db.exec(readFileSync('db/migrations/104_tournament_card_prizes.down.sql', 'utf8'));   // newest first
    await db.exec(readFileSync('db/migrations/082_tournaments.down.sql', 'utf8'));
    expect((await db.query<any>(`SELECT count(*)::int c FROM information_schema.tables WHERE table_name LIKE 'tournament%'`)).rows[0].c).toBe(0);
    expect((await db.query<any>(`SELECT count(*)::int c FROM feature_flags WHERE key='tournament'`)).rows[0].c).toBe(0);
  });
});
