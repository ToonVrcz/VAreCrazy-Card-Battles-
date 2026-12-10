import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

const UP = readFileSync('db/migrations/071_official_synergy_deck.up.sql', 'utf8'), DOWN = readFileSync('db/migrations/071_official_synergy_deck.down.sql', 'utf8');
describe('migration 071 official Synergy sample deck', () => {
  it('adds one official 40-card deck (max 3 copies, only free cards), idempotent, reversible', async () => {
    const db = new PGlite(); await migrateUp(db); await db.exec(UP); await db.exec(UP);
    const rows = (await db.query<any>(`SELECT name, cards, official, player_id FROM shared_decks WHERE official`)).rows;
    expect(rows.length).toBe(1); expect(rows[0].cards.length).toBe(40); expect(rows[0].player_id).toBeNull();
    const n: Record<string, number> = {}; for (const id of rows[0].cards as string[]) n[id] = (n[id] ?? 0) + 1;
    expect(Math.max(...Object.values(n))).toBeLessThanOrEqual(3);
    expect(Object.keys(n).filter(id => id.endsWith('-015')).length).toBe(5);
    for (const id of Object.keys(n)) expect(/^(SPL|TRP)-0(0[1-9]|10)$/.test(id) || /-015$/.test(id), id).toBe(true);   // free basics + Lv15 characters only
    await db.exec(DOWN); expect((await db.query<any>(`SELECT 1 FROM shared_decks WHERE official`)).rows.length).toBe(0);
  });
});
