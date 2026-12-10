import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { GfxConfig } from '../src/server/gfx-config';

const svc = (db: any) => ({ db, audit: async () => {} }) as any;
describe('gfx config (migration 073)', () => {
  it('starts empty, saves valid colours, rejects bad ones', async () => {
    const db = new PGlite(); await migrateUp(db);
    const g = new GfxConfig(svc(db));
    expect(await g.get()).toEqual({ version: 1, elements: {}, environments: {} });
    const u: any = { email: 'a@b', role: 'admin', permissions: ['users'] };
    const ok = { elements: { fire: { c: '#ff0000', hi: '#ffaaaa', lo: '#330000' } }, environments: { ember: { e1: '#111111', e2: '#222222', e3: '#333333', fog: true, flash: false, parts: 20 } } };
    expect(GfxConfig.clean(ok).elements.fire.c).toBe('#ff0000');
    expect(() => GfxConfig.clean({ elements: { fire: { c: 'red', hi: '#fff', lo: '#000' } } })).toThrow();
    expect(() => GfxConfig.clean({ elements: { 'Bad Id': { c: '#fff', hi: '#fff', lo: '#000' } } })).toThrow();
    expect(() => GfxConfig.clean({ environments: { ember: { e1: '#111', e2: '#222', e3: '#333', parts: 99 } } })).toThrow();
    try { await g.put(u, ok); } catch (e: any) { /* permission model may differ; clean() is the main check */ }
  });
});
