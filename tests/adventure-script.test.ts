import { describe, it, expect } from 'vitest';
import { validateScript, getScript, listScripts } from '../src/server/campaign-script';
import { seedPool } from './helpers/seed-pool';

const pool = seedPool();
const s = () => getScript('adventure')!;
describe('Adventure script (Region 1)', () => {
  it('validates against the card pool', () => { expect(validateScript(s(), pool)).toEqual([]); });
  it('has stages 1-03..1-06, all easy bots', () => {
    expect(s().duels.map(d => d.id)).toEqual(['a1-03', 'a1-04', 'a1-05', 'a1-06']);
    expect(s().duels.every(d => d.level === 'easy')).toBe(true);
  });
  it('the main boss is GUIDETEN (1GOKU-015) in the last stage', () => { const d = s().duels[3]; expect(d.enemyCard).toBe('1GOKU-015'); expect(d.deck.filter(c => c === '1GOKU-015')).toHaveLength(3); });
  it('enemy decks are plain: Lv.15 characters only (easy-first rule)', () => {
    for (const d of s().duels) { expect(d.deck).toHaveLength(40); expect(d.deck.every(c => /-015$/.test(c))).toBe(true); expect(d.evo ?? []).toEqual([]); }
  });
  it('does not touch the Follow You story', () => { expect(getScript('follow-you')).not.toBeNull(); expect(listScripts().map(x => x.id)).toContain('follow-you'); });
});
