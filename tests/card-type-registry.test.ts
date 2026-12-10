import { describe, it, expect } from 'vitest';
import { CARD_TYPES, compatReport, typeDef } from '../src/engine/card-type-registry';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';

describe('card type registry', () => {
  it('covers exactly the card_type values the live DB constraint allows', async () => {
    const db = new PGlite(); await migrateUp(db);
    const defs = (await db.query<any>(`SELECT pg_get_constraintdef(oid) d FROM pg_constraint WHERE conrelid='cards'::regclass AND contype='c'`)).rows.map(r => r.d as string);
    const def = defs.find(d => d.includes("'character'") && d.includes("'item'") && !d.includes('support'))!;
    const dbTypes = [...def.matchAll(/'([a-z]+)'/g)].map(x => x[1]);
    expect(dbTypes.length).toBeGreaterThan(0);
    expect(CARD_TYPES.map(t => t.key).sort()).toEqual([...new Set(dbTypes)].sort());
  });
  it('item is CMS-only; spell/trap use support; characters use stats and effects', () => {
    expect(typeDef('item')!.engine).toBe('none');
    expect(typeDef('spell')!.sections.support).toBe('live');
    expect(typeDef('trap')!.hasEffects).toBe(false);
    expect(typeDef('character')!.sections.stats).toBe('live');
  });
  it('compatReport lists only used sections and flags unknown types', () => {
    const r = compatReport('spell');
    expect(r.rows.map(x => x.section)).not.toContain('stats');
    expect(r.rows.find(x => x.section === 'support')!.text).toBe('ใช้ในเกมจริง');
    expect(compatReport('nope').known).toBe(false);
  });
});
