import { describe, it, expect } from 'vitest';
import { validateScript, publicScript } from '../src/server/campaign-script';
import type { Script } from '../src/engine/story-types';
import { seedPool, legalDeck } from './helpers/seed-pool';

const pool = seedPool(), deck = legalDeck(pool);
const fixture = (): Script => ({
  id: 't', title: 'T', cover: 'cover', items: [{ id: 'i1', name: 'Item 1' }, { id: 'i2', name: 'Item 2' }],
  duels: [
    { id: 'd0', enemyName: 'E0', enemyCard: 'BOBO-015', deck, level: 'normal', playerDeck: deck, pays: false },
    { id: 'd1', enemyName: 'E1', enemyCard: 'BOBO-015', deck, level: 'easy', pays: true, item: 'i1' },
    { id: 'd2', enemyName: 'E2', enemyCard: 'PK-015', deck, level: 'hard', pays: true, item: 'i2' }],
  chapters: [{ id: 'c1', title: 'C1', nodes: [
    { kind: 'scene', lines: [{ who: 'A', text: 'hi' }] }, { kind: 'duel', duel: 'd0' },
    { kind: 'hub', prompt: 'p', targets: [
      { id: 't1', label: 'One', card: 'BOBO-015', before: [{ kind: 'scene', lines: [{ who: 'A', text: 'x' }] }], duel: 'd1', after: [{ kind: 'scene', lines: [{ who: 'A', text: 'y', spoiler: true }], spoiler: true }] },
      { id: 't2', label: 'Two', card: 'PK-015', before: [], duel: 'd2', after: [] }] },
    { kind: 'end', text: 'fin' }] }],
});
const bad = (f: (s: Script) => void) => { const s = fixture(); f(s); return validateScript(s, pool); };

describe('campaign script validator', () => {
  it('accepts a minimal valid script', () => { expect(validateScript(fixture(), pool)).toEqual([]); });
  it('rejects a duel deck that fails the 40-card rules', () => {
    const p = bad(s => { s.duels[1].deck = deck.slice(0, 39); });
    expect(p.some(x => x.includes('d1'))).toBe(true);
  });
  it('rejects a hub target whose duel id does not exist', () => {
    const p = bad(s => { (s.chapters[0].nodes[2] as any).targets[0].duel = 'nope'; }); expect(p.some(x => x.includes('nope'))).toBe(true);
  });
  it('rejects duplicate duel ids', () => { expect(bad(s => { s.duels[2].id = 'd1'; }).length).toBeGreaterThan(0); });
  it('rejects an item id that is not in items', () => { expect(bad(s => { s.duels[1].item = 'ghost'; }).some(x => x.includes('ghost'))).toBe(true); });
  it('rejects two duels granting the same item', () => { expect(bad(s => { s.duels[2].item = 'i1'; }).length).toBeGreaterThan(0); });
  it('rejects spoiler content outside a target "after"', () => {
    expect(bad(s => { (s.chapters[0].nodes[2] as any).targets[0].before[0].lines[0].spoiler = true; }).length).toBeGreaterThan(0);
    expect(bad(s => { (s.chapters[0].nodes[0] as any).spoiler = true; }).length).toBeGreaterThan(0);
  });
  it('rejects an unknown card id in a deck or as hub card', () => {
    expect(bad(s => { s.duels[1].deck = [...deck.slice(1), 'NOPE-001']; }).length).toBeGreaterThan(0);
    expect(bad(s => { (s.chapters[0].nodes[2] as any).targets[1].card = 'NOPE-015'; }).length).toBeGreaterThan(0);
  });
  it('publicScript removes every deck', () => {
    const t = JSON.stringify(publicScript(fixture()));
    expect(t).not.toContain('"deck"'); expect(t).not.toContain('"evo"'); expect(t).not.toContain('"playerDeck"'); expect(t).toContain('"enemyName":"E1"');
  });
  it('hub target map position must be within 0-100 (and is optional)', () => {
    const ok = fixture(); expect(validateScript(ok, pool)).toEqual([]);
    const hub = (x: Script) => x.chapters[0].nodes.find((n: any) => n.kind === 'hub') as any;
    const a = fixture(); hub(a).targets[0].map = { x: 20, y: 80 }; expect(validateScript(a, pool)).toEqual([]);
    const b = fixture(); hub(b).targets[0].map = { x: 120, y: 5 }; expect(validateScript(b, pool).join()).toMatch(/map x\/y must be 0-100/);
  });
});
