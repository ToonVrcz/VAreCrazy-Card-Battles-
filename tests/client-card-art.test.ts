import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { existsSync, readFileSync } from 'node:fs';
import { migrateUp } from '../db/migrate';
import { defs } from '../src/play-entry';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));
const by = new Map<string, any>(defs.map((d: any) => [d.id, d]));

describe('the play page knows every card the game can deal', () => {
  it('every card a migration creates has a client entry with a picture that exists', async () => {
    const db = new PGlite(); await migrateUp(db);
    // the counter traps (074) and other later cards are inserted only when their base card exists: seed the base, then replay
    await db.exec(readFileSync('db/seed/counter-trap.sql', 'utf8'));
    await db.exec(readFileSync('db/migrations/074_counter_traps.up.sql', 'utf8'));
    const ids = (await db.query<any>(`SELECT character_id FROM cards`)).rows.map(r => r.character_id);
    expect(ids).toContain('TRP-057');
    const bad = ids.filter(id => { const d = by.get(id); return !d || !d.img || !existsSync('.' + d.img); });
    expect(bad).toEqual([]);
  });
});
