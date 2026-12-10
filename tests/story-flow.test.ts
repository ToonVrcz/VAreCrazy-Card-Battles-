import { describe, it, expect } from 'vitest';
import { getScript } from '../src/server/campaign-script';
import { startCursor, stepAt, advance, chooseTarget, itemsOf, resumeCursor, type Cursor } from '../src/engine/story-flow';

const s = getScript('follow-you')!, none = new Set<string>();
const hubIdx = s.chapters[0].nodes.findIndex(n => n.kind === 'hub'), duelIdx = s.chapters[0].nodes.findIndex(n => n.kind === 'duel');
const walkTo = (k: Cursor, pred: (k: Cursor) => boolean, cl: Set<string>, max = 200) => { for (let i = 0; i < max && !pred(k); i++) { const nk = advance(s, k, cl); if (JSON.stringify(nk) === JSON.stringify(k)) break; k = nk; } return k; };
const all = new Set(s.duels.map(d => d.id));

describe('story flow', () => {
  it('starts at the first scene of chapter 1', () => { const st = stepAt(s, startCursor(s), none); expect(st.kind).toBe('scene'); expect((st as any).scene.img).toBe('op-01'); });
  it('walking the opening reaches the opening duel and cannot skip it', () => {
    const k = walkTo(startCursor(s), k => stepAt(s, k, none).kind === 'duel', none); expect(stepAt(s, k, none)).toMatchObject({ kind: 'duel', duel: 'opening-godwa' });
    expect(advance(s, k, none)).toEqual(k);
  });
  it('after clearing the opening duel the story continues to the hub', () => {
    const cl = new Set(['opening-godwa']), k = walkTo(startCursor(s), k => stepAt(s, k, cl).kind === 'hub', cl); expect(stepAt(s, k, cl).kind).toBe('hub'); expect(k.n).toBe(hubIdx);
  });
  it('the hub offers 5 targets in free order; an unknown target throws', () => {
    const hub: Cursor = { c: 0, n: hubIdx, i: 0 }, st: any = stepAt(s, hub, none);
    expect(st.state.map((x: any) => x.id)).toEqual(['pk', 'guideten', 'lalaping', 'bobo', 'asuna']);
    for (const id of st.state.map((x: any) => x.id)) expect(chooseTarget(s, hub, id).t).toBe(id);
    expect(() => chooseTarget(s, hub, 'nobody')).toThrow();
  });
  it('a target walks before -> duel -> after -> back to the hub; after scenes need the cleared duel', () => {
    const hub: Cursor = { c: 0, n: hubIdx, i: 0 };
    let k = chooseTarget(s, hub, 'bobo'); const seen: string[] = [];
    for (let i = 0; i < 10; i++) { const st = stepAt(s, k, none); seen.push(st.kind); if (st.kind === 'duel') break; k = advance(s, k, none); }
    expect(seen.at(-1)).toBe('duel'); expect(seen.slice(0, -1).every(x => x === 'scene')).toBe(true);
    expect(advance(s, k, none)).toEqual(k);                                           // cannot skip the duel
    const cl = new Set(['bobo']); k = advance(s, k, cl);
    expect(k.phase).toBe('after'); expect(stepAt(s, k, cl).kind).toBe('scene');
    k = advance(s, k, cl); expect(stepAt(s, k, cl).kind).toBe('hub'); expect(k.t).toBeUndefined();
    expect(stepAt(s, { ...k, t: 'bobo', phase: 'after', i: 0 }, none).kind).toBe('duel');   // no cleared duel -> no after scenes
  });
  it('rematching a cleared target goes straight to its duel and back to the hub', () => {
    const cl = new Set(['pk']), k = chooseTarget(s, { c: 0, n: hubIdx, i: 0 }, 'pk', cl);
    expect(stepAt(s, k, cl)).toMatchObject({ kind: 'duel', duel: 'pk' }); expect(stepAt(s, advance(s, k, cl), cl).kind).toBe('hub');
  });
  it('the hub with 5/5 cleared advances to chapter 2 and with 4/5 it stays', () => {
    const four = new Set(['opening-godwa', 'pk', 'guideten', 'lalaping', 'bobo']), hub: Cursor = { c: 0, n: hubIdx, i: 0 };
    expect(advance(s, hub, four)).toEqual(hub); const k = advance(s, hub, all); expect(k).toEqual({ c: 1, n: 0, i: 0 }); expect(stepAt(s, k, all).kind).toBe('scene');
  });
  it('itemsOf maps cleared duels to items; the opening duel grants none', () => {
    expect(itemsOf(s, new Set(['opening-godwa']))).toEqual([]); expect(itemsOf(s, all)).toEqual(['tumbler', 'shirt', 'orb', 'cap', 'relic-stand']);
  });
  it('resumeCursor starts fresh with nothing cleared and skips cleared gates otherwise', () => {
    expect(resumeCursor(s, none)).toEqual(startCursor(s)); expect(resumeCursor(s, new Set(['opening-godwa']))).toEqual({ c: 0, n: hubIdx, i: 0 });
    expect(duelIdx).toBeLessThan(hubIdx);
  });
});
