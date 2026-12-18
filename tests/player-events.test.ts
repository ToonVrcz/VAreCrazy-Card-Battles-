import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp, migrateDown } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { Analytics, cleanEvent } from '../src/server/analytics';

const S = 'abcdef123456';
async function setup() { const db = new PGlite(); await migrateUp(db); const svc = new CardService(db, '/tmp/vcz-test-storage'); return { db, svc, an: new Analytics(svc), eco: new Economy(svc) }; }

import { cleanEvent as _ce } from '../src/server/analytics';
it('accepts result_shown and next_action_shown with an allowlisted action', () => {
  expect(_ce({ name: 'result_shown', session: 'abcdefgh1234', props: { mode: 'bot', outcome: 'win' } })).toMatchObject({ name: 'result_shown' });
  expect(_ce({ name: 'next_action_shown', session: 'abcdefgh1234', props: { action: 'story', evil: 'x' } })?.props).toEqual({ action: 'story' });
});

describe('player funnel events (migration 085)', () => {
  it('cleanEvent keeps only allowlisted names/props', () => {
    expect(cleanEvent({ name: 'evil', session: S })).toBeNull();
    expect(cleanEvent({ name: 'game_opened', session: 'x' })).toBeNull();
    const e = cleanEvent({ name: 'battle_completed', session: S, props: { mode: 'bot', outcome: 'win', turns: 9, email: 'a@b.c', feature: '<script>', step: 'ch_1' } })!;
    expect(e.props).toEqual({ mode: 'bot', outcome: 'win', turns: 9, step: 'ch_1' });
  });
  it('stores an event with and without a profile; bad profile key still stores anonymously', async () => {
    const { db, an, eco } = await setup();
    const p = await eco.createProfile('Tester');
    expect(await an.track(p.key, { name: 'first_battle_started', session: S, props: { mode: 'bot', first: '1' } })).toBe(true);
    expect(await an.track(undefined, { name: 'game_opened', session: S })).toBe(true);
    expect(await an.track('not-a-key', { name: 'game_opened', session: S })).toBe(true);
    const r = (await db.query(`SELECT player_id, name, props FROM player_events ORDER BY id`)).rows as any[];
    expect(r.length).toBe(3); expect(r[0].player_id).not.toBeNull(); expect(r[1].player_id).toBeNull(); expect(r[2].player_id).toBeNull();
    expect(r[0].props).toEqual({ mode: 'bot', first: '1' });
  });
  it('rate limits per session and never throws; table absent = dropped', async () => {
    const { db, an } = await setup();
    for (let i = 0; i < 300; i++) await db.query(`INSERT INTO player_events(session,name) VALUES ($1,'game_opened')`, [S]);
    expect(await an.track(undefined, { name: 'game_opened', session: S })).toBe(false);
    expect(await an.track(undefined, { name: 'game_opened', session: 'zzzzzzzz9' })).toBe(true);
    await migrateDown(db, 1);
    expect(await an.track(undefined, { name: 'game_opened', session: 'zzzzzzzz9' })).toBe(false);
  });
});

it('keeps the abandon context (turns, LP, phase, whose turn) and drops bad values', () => {
  const e = cleanEvent({ name: 'battle_abandoned', session: 'abcdefgh1234', props: { mode: 'bot', turns: 7, lp: 40, foe: 55, ph: 'battle', mine: '1', evil: 'x' } })!;
  expect(e.props).toEqual({ mode: 'bot', turns: 7, lp: 40, foe: 55, ph: 'battle', mine: '1' });
  expect(cleanEvent({ name: 'battle_abandoned', session: 'abcdefgh1234', props: { ph: 'x<y', mine: '2' } })!.props).toEqual({});
});
it('accepts the Adventure events with stage/guide codes and rejects bad ones', () => {
  expect(cleanEvent({ name: 'adventure_stage_result', session: 'abcdefgh1234', props: { stage: 'a1-03', outcome: 'win', turns: 9, evil: 'x' } })!.props).toEqual({ stage: 'a1-03', outcome: 'win', turns: 9 });
  expect(cleanEvent({ name: 'adventure_guide_picked', session: 'abcdefgh1234', props: { guide: 'toon' } })!.props).toEqual({ guide: 'toon' });
  expect(cleanEvent({ name: 'adventure_boss_defeated', session: 'abcdefgh1234', props: { stage: 'a2-06' } })).toMatchObject({ name: 'adventure_boss_defeated' });
  expect(cleanEvent({ name: 'adventure_stage_started', session: 'abcdefgh1234', props: { stage: '<script>' } })!.props).toEqual({});
});
