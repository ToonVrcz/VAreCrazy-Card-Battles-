import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { loadPlayConfig } from '../src/server/play-config';

describe('play config carries Game Synergy display names', () => {
  it('maps every affiliation key to its current CMS name', async () => {
    const db = new PGlite(); await migrateUp(db);
    await db.exec(`INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('affiliation','among-us','Detective') ON CONFLICT (taxonomy_key,key) DO UPDATE SET name='Detective'`);
    const cfg = await loadPlayConfig(db as any);
    expect(cfg.synergy.names?.['among-us']).toBe('Detective');
  });
});
