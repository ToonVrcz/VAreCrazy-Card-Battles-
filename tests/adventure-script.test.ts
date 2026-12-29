import { describe, it, expect } from 'vitest';
import { validateScript, getScript, listScripts } from '../src/server/campaign-script';
import { seedPool } from './helpers/seed-pool';

const pool = seedPool();
const s = () => getScript('adventure')!;
describe('Adventure script (Region 1)', () => {
  it('validates against the card pool', () => { expect(validateScript(s(), pool)).toEqual([]); });
  it('has stages 1-03..1-06, all easy bots', () => {
    expect(s().duels.map(d => d.id)).toEqual(['a1-03', 'a1-04', 'a1-05', 'a1-06', 'a2-03', 'a2-04', 'a2-05', 'a2-06']);
    expect(s().duels.every(d => d.level === 'easy')).toBe(true);
  });
  it('Region 2 boss is BADGUY and rewards its card', () => { const d = s().duels[7]; expect(d.enemyCard).toBe('BADGUY-015'); expect(d.rewardCard).toBe('BADGUY-015'); expect(d.deck.filter(c => c === 'BADGUY-015')).toHaveLength(3); });
  it('the main boss is GUIDETEN (1GOKU-015) in the last stage', () => { const d = s().duels[3]; expect(d.enemyCard).toBe('1GOKU-015'); expect(d.deck.filter(c => c === '1GOKU-015')).toHaveLength(3); });
  it('enemy decks are plain: Lv.15 characters only (easy-first rule)', () => {
    for (const d of s().duels) { expect(d.deck).toHaveLength(40); expect(d.deck.every(c => /-015$/.test(c))).toBe(true); expect(d.evo ?? []).toEqual([]); }
  });
  it('does not touch the Follow You story', () => { expect(getScript('follow-you')).not.toBeNull(); expect(listScripts().map(x => x.id)).toContain('follow-you'); });
});

import { PGlite as PG2 } from '@electric-sql/pglite';
import { readFileSync as rf2 } from 'node:fs';
import { migrateUp as mu2 } from '../db/migrate';
import { CardService as CS2 } from '../src/server/service';
import { Economy as Eco2 } from '../src/server/economy';
import { Campaign as Camp2 } from '../src/server/campaign';
import { seedPool as sp2, legalDeck as ld2 } from './helpers/seed-pool';
describe('Adventure is always easy', () => {
  it('forces the easy tier even when the client asks for hard', async () => {
    const db = new PG2(); await mu2(db);
    const svc = new CS2(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const admin = (await svc.login('a@x.com', 'password123')).user;
    for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, JSON.parse(rf2(`db/seed/${f}`, 'utf8')));
    await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
    const eco = new Eco2(svc), p = await eco.createProfile(), camp = new Camp2(svc);
    const r = await camp.startDuel(p.key, 'adventure', 'a1-03', ld2(sp2()), undefined, 'hard');
    const row = (await db.query(`SELECT meta FROM play_rooms WHERE code=$1`, [r.code])).rows[0];
    expect(row.meta.campaign.tier).toBe('easy');
  }, 60000);
});
