import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

const DOWN = readFileSync('db/migrations/072_official_decks.down.sql', 'utf8'), UP = readFileSync('db/migrations/072_official_decks.up.sql', 'utf8');
describe('migration 072 official decks for "Deck แนะนำ"', () => {
  it('adds two official 40-card decks (max 3 copies), is idempotent and reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    const rows = async () => (await db.query<any>(`SELECT name, cards, official, player_id FROM shared_decks WHERE official AND name IN ('ละลายเกาะ','หลุมพลาง') ORDER BY name`)).rows;
    await db.exec(UP); await db.exec(UP);
    const r = await rows(); expect(r.map(x => x.name)).toEqual(['ละลายเกาะ', 'หลุมพลาง']);
    for (const d of r) {
      expect(d.player_id).toBeNull(); expect(d.cards).toHaveLength(40);
      const n = new Map<string, number>(); for (const id of d.cards as string[]) n.set(id, (n.get(id) ?? 0) + 1);
      expect(Math.max(...n.values())).toBeLessThanOrEqual(3);
      expect([...n.entries()].filter(([id]) => id.endsWith('-015')).reduce((s, [, c]) => s + c, 0)).toBeGreaterThanOrEqual(3);
    }
    await db.exec(DOWN); expect(await rows()).toHaveLength(0);
  });
});
