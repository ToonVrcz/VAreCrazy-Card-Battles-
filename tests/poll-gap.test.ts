import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Every poll of an online match counts against the server plan's monthly quota (PERF-01, 2026-12-26).
const src = readFileSync('public/play.html', 'utf8').match(/function pollGap\([\s\S]*?\n return [^\n]*\}\n/)![0];
const gap = new Function(src + 'return pollGap')() as (o: any, g: any, hidden: boolean, now: number) => number;
const on = { live: true, deadline: 90_000, skew: 0 }, mine = { active: 0, winner: null }, theirs = { active: 1, winner: null };
describe('pollGap', () => {
  it('asks less on my turn than on the opponent turn', () => { expect(gap(on, mine, false, 0)).toBe(4500); expect(gap(on, theirs, false, 0)).toBe(2000); });
  it('a pending answer decides whose move it is', () => {
    expect(gap(on, { ...mine, pending: { responder: 1 } }, false, 0)).toBe(2000);
    expect(gap(on, { ...theirs, pending: { responder: 0 } }, false, 0)).toBe(4500);
  });
  it('keeps the normal pace near the end of the turn time, also with a clock difference', () => {
    expect(gap(on, mine, false, 88_000)).toBe(1500); expect(gap({ ...on, skew: 5_000 }, mine, false, 83_000)).toBe(1500);
  });
  it('a game against the server bot barely asks: its moves come back with my own', () => {
    const o = { ...on, arena: {} };
    expect(gap(o, mine, false, 0)).toBe(12000); expect(gap(o, mine, true, 0)).toBe(24000);
    expect(gap(o, mine, false, 88_000)).toBe(1500);
  });
  it('slows down on a result screen that is left open', () => { const o: any = { live: false }, g = { active: 0, winner: 0 }; expect(gap(o, g, false, 1000)).toBe(3000); expect(gap(o, g, false, 100_000)).toBe(3000); expect(gap(o, g, false, 130_000)).toBe(30000); });
  it('waiting rooms 1.5 s, finished games 3 s, spectators as the opponent turn, hidden page half as often', () => {
    expect(gap({}, null, false, 0)).toBe(1500); expect(gap({ live: false }, { active: 0, winner: 1 }, false, 0)).toBe(3000);
    expect(gap({ ...on, spec: true }, mine, false, 0)).toBe(2000); expect(gap(on, theirs, true, 0)).toBe(4000);
  });
});
