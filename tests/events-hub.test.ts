// Events hub (owner 2026-12-24).
import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy, ECONOMY, LOGIN_REWARDS, MISSIONS } from '../src/server/economy';
import { CAMPAIGN } from '../src/server/campaign-rules';

async function world() {
  const db = new PGlite(); await migrateUp(db);
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  return { svc, admin: (await svc.login('a@x.com', 'password123')).user, eco: new Economy(svc) };
}

describe('events hub', () => {
  it('a banner keeps its picture, link and kind, and the player sees them', async () => {
    const w = await world();
    const r = await w.svc.addEvent(w.admin, { title: 'การ์ดใหม่', kind: 'card', image_path: '/media/ab12.webp', link: 'draw' });
    let e = (await w.eco.events()).items[0];
    expect(e).toMatchObject({ title: 'การ์ดใหม่', kind: 'card', image: '/media/ab12.webp', link: 'draw' });
    await w.svc.updateEvent(w.admin, r.id, { title: 'x' });   // fields not sent are kept
    e = (await w.eco.events()).items[0]; expect(e).toMatchObject({ kind: 'card', image: '/media/ab12.webp', link: 'draw' });
  });
  it('refuses pictures from other sites, script links and unknown kinds', async () => {
    const w = await world();
    for (const bad of [{ image_path: 'https://evil.example/x.png' }, { image_path: '/media/../../x' }, { link: 'javascript:alert(1)' }, { link: 'http://x.example' }, { kind: 'ads' }])
      await expect(w.svc.addEvent(w.admin, { title: 't', ...bad })).rejects.toMatchObject({ code: 400 });
    await expect(w.svc.addEvent(w.admin, { title: 't', link: 'https://varecrazy.com/th', image_path: '/assets/lobby/hero.jpg' })).resolves.toMatchObject({ ok: true });
  });
  it('sends the real reward numbers so the page cannot drift from the rules', async () => {
    const w = await world(), { rewards } = await w.eco.events();
    expect(rewards).toEqual({ loginWeek: LOGIN_REWARDS.reduce((a, b) => a + b, 0), missionsDay: MISSIONS.reduce((a, m) => a + m.points, 0), win: ECONOMY.winPoints, lose: ECONOMY.losePoints, minTurns: ECONOMY.minTurnsForReward, matchesPerDay: ECONOMY.maxRewardedPerDay, storyWin: 35, storyDay: CAMPAIGN.dailyCap, seasonMin: 20, seasonMax: 400 });
  });
});
