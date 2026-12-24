import { describe, it, expect } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { getScript, validateScript, publicScript } from '../src/server/campaign-script.ts';
import { startCursor, stepAt, advance, chooseTarget, itemsOf, type Cursor } from '../src/engine/story-flow.ts';
import { defs } from '../src/play-entry.ts';

const s = () => getScript('lalaping')!;
const scenes = (x: any): any[] => x && typeof x === 'object' ? (x.kind === 'scene' ? [x] : Object.values(x).flatMap(scenes)) : [];

describe('LALAPING story', () => {
  it('is valid: decks, items, duels and scenes', () => {
    expect(validateScript(s(), new Map((defs as any[]).map(c => [c.id, c])))).toEqual([]);
  });
  it('uses duel ids that no other story or library deck uses', () => {
    const fy = new Set(getScript('follow-you')!.duels.map(d => d.id));
    for (const d of s().duels) { expect(d.id.startsWith('lp-')).toBe(true); expect(fy.has(d.id)).toBe(false); }
  });
  it('meets nobody from the Follow You story except Follow You (owner rule 2026-12-24)', () => {
    const fy = new Set(getScript('follow-you')!.duels.map(d => d.enemyCard));
    for (const d of s().duels) expect(fy.has(d.enemyCard), d.id).toBe(false);
    const who = new Set(scenes(s()).flatMap(n => n.lines.map((l: any) => l.who)));
    for (const n of ['PK', 'Guide ten', 'BOBO', 'ASUNA', 'GOD WA', 'Copter', 'Alpha Mother']) expect(who.has(n), n).toBe(false);
    expect(who.has('Follow You')).toBe(true); expect(who.has('SATOSHI')).toBe(true);
  });
  it('has every picture on disk, scenes under 250 KB', () => {
    const f = (k: string, e = 'webp') => `assets/story/lalaping/${k}.${e}`;
    for (const n of scenes(s())) { expect(existsSync(f(n.img)), n.img).toBe(true); expect(statSync(f(n.img)).size, n.img).toBeLessThanOrEqual(250 * 1024); for (const l of n.lines) if (l.portrait) expect(existsSync(f(l.portrait)), l.portrait).toBe(true); }
    for (const d of s().duels) expect(existsSync(f('card-' + d.enemyCard)), d.enemyCard).toBe(true);
    for (const i of s().items) expect(existsSync(f('item-' + i.id, 'png')), i.id).toBe(true);
    const hub: any = s().chapters[0].nodes.find(n => n.kind === 'hub'); for (const t of hub.targets) expect(existsSync(f('portrait-' + t.id)), t.id).toBe(true);
    for (const k of ['cover-wide', 'cover-tall', 'cover-square', 'map-wide', 'map-tall']) expect(existsSync(f(k)), k).toBe(true);
  });
  it('never sends enemy decks to players', () => { expect(JSON.stringify(publicScript(s()))).not.toContain('"deck"'); });
  it('plays from start to end in any order; road scenes play once, after the 1st and 3rd shard', () => {
    const sc = s(), cleared = new Set<string>(), seen: string[] = []; let k: Cursor = startCursor(sc); const order = ['skymoon', 'taimam', 'thomas', 'wendywendie', 'smile'];
    for (let i = 0; i < 300; i++) {
      const st = stepAt(sc, k, cleared);
      if (st.kind === 'end') break;
      if (st.kind === 'scene') seen.push(st.scene.img!);
      if (st.kind === 'duel') cleared.add(st.duel);
      if (st.kind === 'hub') { const t = order.shift(); if (t) { k = chooseTarget(sc, k, t, cleared); continue; } }
      k = advance(sc, k, cleared);
    }
    expect(stepAt(sc, k, cleared).kind).toBe('end');
    expect(seen.length).toBe(42); expect(new Set(seen).size).toBe(42);
    expect(seen[seen.indexOf('camp-01') - 1]).toBe('skymoon-04'); expect(seen[seen.indexOf('camp-02') - 1]).toBe('thomas-04');
    expect(itemsOf(sc, cleared).length).toBe(5);
  });
  it('a rematch returns to the map without replaying a road scene', () => {
    const sc = s(), n = sc.chapters[0].nodes.findIndex(x => x.kind === 'hub'), c = new Set(['lp-opening-feaw', 'lp-thomas']);
    expect(stepAt(sc, advance(sc, chooseTarget(sc, { c: 0, n, i: 0 }, 'thomas', c), c), c).kind).toBe('hub');
  });
});
