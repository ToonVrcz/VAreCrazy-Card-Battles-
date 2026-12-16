import { describe, it, expect } from 'vitest';
import { pickNextAction, type NextCtx } from '../src/engine/next-action';

const base: NextCtx = { claimable: 0, loginReady: false, loginPoints: null, storyOpen: false, tutorialChapter: null, usingStarter: false, games: 1, canReplay: false };
const pick = (o: Partial<NextCtx>) => pickNextAction({ ...base, ...o });

describe('pickNextAction (one recommended step, chosen from real state)', () => {
  it('claimable mission wins over everything', () => {
    const a = pick({ claimable: 2, loginReady: true, storyOpen: true, tutorialChapter: 1, usingStarter: true, games: 9, canReplay: true });
    expect(a.id).toBe('mission'); expect(a.label).toContain('(2)');
  });
  it('login bonus next, showing the server value only when known', () => {
    expect(pick({ loginReady: true, loginPoints: 30, storyOpen: true }).label).toContain('+30 Point');
    expect(pick({ loginReady: true, loginPoints: null }).label).not.toContain('+');
  });
  it('story, then tutorial, then deck, then replay, then lobby', () => {
    expect(pick({ storyOpen: true, tutorialChapter: 0, usingStarter: true, games: 5, canReplay: true }).id).toBe('story');
    expect(pick({ tutorialChapter: 2, usingStarter: true, games: 5, canReplay: true })).toMatchObject({ id: 'tutorial', label: expect.stringContaining('บทที่ 3') });
    expect(pick({ usingStarter: true, games: 3, canReplay: true }).id).toBe('deck');
    expect(pick({ usingStarter: true, games: 2, canReplay: true }).id).toBe('replay');
    expect(pick({}).id).toBe('lobby');
  });
  it('never recommends PvP / quick match (population is tiny) and never invents a mission', () => {
    for (const o of [{}, { canReplay: true }, { usingStarter: true, games: 9 }]) expect(JSON.stringify(pick(o))).not.toMatch(/PvP|จับคู่/);
    expect(pick({ claimable: 0 }).id).not.toBe('mission');
  });
});
