import { describe, it, expect } from 'vitest';
import { tournamentWorld } from './helpers/tournament-world';
import { Features } from '../src/server/features';
import { TOURNAMENT_SIZES } from '../src/engine/tournament-pairing';

const viewer = { id: 'v', email: 'v@x.com', role: 'viewer' } as any;

describe('tournament admin', () => {
  it('create rejects size 7 and 3', async () => {
    const w = await tournamentWorld(0);
    await expect(w.ta.create(w.admin, { name: 'T', size: 7 })).rejects.toThrow();
    await expect(w.ta.create(w.admin, { name: 'T', size: 3 })).rejects.toThrow();
  });
  it('create accepts all nine sizes and starts as draft', async () => {
    const w = await tournamentWorld(0);
    for (const size of TOURNAMENT_SIZES) {
      const { id } = await w.ta.create(w.admin, { name: 'T' + size, size });
      expect((await w.ta.get(w.admin, id)).tournament.status).toBe('draft');
    }
    expect((await w.ta.list(w.admin)).tournaments).toHaveLength(9);
  });
  it('create needs a name and the users permission (403 for a viewer)', async () => {
    const w = await tournamentWorld(0);
    await expect(w.ta.create(w.admin, { name: '  ', size: 8 })).rejects.toThrow();
    await expect(w.ta.create(viewer, { name: 'T', size: 8 })).rejects.toMatchObject({ code: 403 });
  });
  it('config defaults: prep 300, between 60, maxLevel 40, evo max 15', async () => {
    const w = await tournamentWorld(0);
    const { id } = await w.ta.create(w.admin, { name: 'T', size: 8 });
    const c = (await w.ta.get(w.admin, id)).tournament.config;
    expect(c.prepSeconds).toBe(300); expect(c.betweenGameSeconds).toBe(60);
    expect(c.cardRules).toEqual({ maxLevel: 40, banned: [], maxEvoCards: 15 });
    expect(c.prizes.first).toEqual({ points: 0, coin: 0 });
  });
  it('config clamps prepSeconds 5 to 60 and 5000 to 900, between 0 stays 0, prizes are non-negative integers', async () => {
    const w = await tournamentWorld(0);
    const mk = async (config: any) => (await w.ta.get(w.admin, (await w.ta.create(w.admin, { name: 'T', size: 8, config })).id)).tournament.config;
    expect((await mk({ prepSeconds: 5 })).prepSeconds).toBe(60);
    expect((await mk({ prepSeconds: 5000 })).prepSeconds).toBe(900);
    expect((await mk({ betweenGameSeconds: 0 })).betweenGameSeconds).toBe(0);
    expect((await mk({ betweenGameSeconds: 2 })).betweenGameSeconds).toBe(15);
    const p = (await mk({ prizes: { first: { points: -5, coin: 2.7 } } })).prizes.first;
    expect(p).toEqual({ points: 0, coin: 2 });
  });
  it('open follows draft→registration→checkin only', async () => {
    const w = await tournamentWorld(0);
    const { id } = await w.ta.create(w.admin, { name: 'T', size: 8 });
    await expect(w.ta.open(w.admin, id, 'checkin')).rejects.toMatchObject({ code: 409 });
    await w.ta.open(w.admin, id, 'registration');
    await expect(w.ta.open(w.admin, id, 'registration')).rejects.toMatchObject({ code: 409 });
    await w.ta.open(w.admin, id, 'checkin');
    expect((await w.ta.get(w.admin, id)).tournament.status).toBe('checkin');
  });
  it('update works in draft and registration, refused after check-in opened', async () => {
    const w = await tournamentWorld(0);
    const { id } = await w.ta.create(w.admin, { name: 'T', size: 8 });
    await w.ta.update(w.admin, id, { name: 'T2', size: 12 });
    await w.ta.open(w.admin, id, 'registration');
    await w.ta.update(w.admin, id, { config: { prepSeconds: 120 } });
    await w.ta.open(w.admin, id, 'checkin');
    await expect(w.ta.update(w.admin, id, { name: 'T3' })).rejects.toMatchObject({ code: 409 });
    const t = (await w.ta.get(w.admin, id)).tournament;
    expect(t.name).toBe('T2'); expect(t.size).toBe(12); expect(t.config.prepSeconds).toBe(120);
  });
  it('feature flag tournament toggles through setTournament and shows in publicFlags', async () => {
    const w = await tournamentWorld(0), f = new Features(w.svc);
    expect((await f.publicFlags()).tournament).toBe(false);
    await f.setTournament(w.admin, { enabled: true });
    expect((await f.publicFlags()).tournament).toBe(true);
    expect((await f.tournamentStatus(w.admin)).enabled).toBe(true);
    await expect(f.setTournament(viewer, { enabled: false })).rejects.toMatchObject({ code: 403 });
    await expect(f.setTournament(w.admin, { enabled: 'yes' as any })).rejects.toMatchObject({ code: 422 });
  });
  it('every admin action is written to the audit log', async () => {
    const w = await tournamentWorld(0);
    const { id } = await w.ta.create(w.admin, { name: 'T', size: 8 });
    await w.ta.open(w.admin, id, 'registration');
    const a = (await w.db.query<any>(`SELECT action FROM audit_log WHERE entity='tournament' AND entity_id=$1 ORDER BY id`, [id])).rows.map(r => r.action);
    expect(a).toEqual(['tournament.create', 'tournament.open']);
  });
});
