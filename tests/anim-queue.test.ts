import { describe, it, expect } from 'vitest';
import { createPerfGovernor } from '../src/engine/perf-governor';
import { createAnimQueue, resolveLevel, nextLevel, type AnimLevel, type AnimJob, type Timer } from '../src/engine/anim-queue';

// manual clock so the tests need no real waiting
function clock() {
  let t = 0, id = 0; const q = new Map<number, { at: number; fn: () => void }>();
  const timer: Timer = { set: (fn, ms) => { q.set(++id, { at: t + ms, fn }); return id; }, clear: h => { q.delete(h as number); } };
  const tick = (ms: number) => { const end = t + ms; for (;;) { let b: [number, { at: number; fn: () => void }] | null = null; for (const e of q) if (e[1].at <= end && (!b || e[1].at < b[1].at)) b = e; if (!b) break; q.delete(b[0]); t = b[1].at; b[1].fn(); } t = end; };
  return { timer, tick };
}
function mk(log: string[], name: string, extra: Partial<AnimJob> = {}): AnimJob {
  return { kind: 'x', ms: 100, run: () => log.push('run:' + name), settle: () => log.push('settle:' + name), ...extra };
}
const setup = (lvl: AnimLevel = 'full', o: any = {}) => { const c = clock(); let level = lvl; const q = createAnimQueue({ level: () => level, timer: c.timer, ...o }); return { q, c, set: (l: AnimLevel) => { level = l; } }; };

describe('animation level', () => {
  it('vcz_anim wins; old Eco means off; OS reduce-motion means reduced; else full', () => {
    expect(resolveLevel('reduced', '1', false)).toBe('reduced');
    expect(resolveLevel(null, '1', false)).toBe('off');
    expect(resolveLevel(null, '0', true)).toBe('reduced');
    expect(resolveLevel(undefined, null, false)).toBe('full');
    expect(resolveLevel('junk', null, false)).toBe('full');
  });
  it('cycles full -> reduced -> off -> full', () => {
    expect(nextLevel('full')).toBe('reduced'); expect(nextLevel('reduced')).toBe('off'); expect(nextLevel('off')).toBe('full');
  });
});

describe('animation queue', () => {
  it('plays jobs one after another and settles each exactly once', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add(mk(log, 'a')); q.add(mk(log, 'b'));
    expect(log).toEqual(['run:a']);
    c.tick(100); expect(log).toEqual(['run:a', 'settle:a', 'run:b']);
    c.tick(100); expect(log).toEqual(['run:a', 'settle:a', 'run:b', 'settle:b']);
    expect(q.busy()).toBe(false);
  });
  it('higher priority waiting job goes first; equal priority keeps order', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add(mk(log, 'first')); q.add(mk(log, 'low', { prio: 1 })); q.add(mk(log, 'hi', { prio: 9 })); q.add(mk(log, 'low2', { prio: 1 }));
    c.tick(1000);
    expect(log.filter(x => x.startsWith('run:'))).toEqual(['run:first', 'run:hi', 'run:low', 'run:low2']);
  });
  it('the same key is played only once (event ids repeat after a re-render)', () => {
    const { q, c } = setup(); const log: string[] = [];
    expect(q.add(mk(log, 'e1', { key: 'ev1' }))).toBe(true);
    expect(q.add(mk(log, 'e1again', { key: 'ev1' }))).toBe(false);
    c.tick(500); expect(log).toEqual(['run:e1', 'settle:e1']);
  });
  it('a job can never run longer than the cap', () => {
    const { q, c } = setup('full', { maxJobMs: 300 }); const log: string[] = [];
    q.add(mk(log, 'long', { ms: 99999 })); c.tick(299); expect(log).toEqual(['run:long']); c.tick(1); expect(log).toEqual(['run:long', 'settle:long']);
  });
  it('skip settles the running and every waiting job immediately', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add(mk(log, 'a')); q.add(mk(log, 'b')); q.add(mk(log, 'c', { lane: 'par' }));
    q.skip();
    expect(log.filter(x => x.startsWith('settle:')).sort()).toEqual(['settle:a', 'settle:b', 'settle:c']);
    c.tick(1000); expect(log.filter(x => x === 'settle:a').length).toBe(1);
    expect(log).not.toContain('run:b'); expect(q.busy()).toBe(false);
  });
  it('level off: nothing is drawn but every job still settles (final state is shown)', () => {
    const { q } = setup('off'); const log: string[] = [];
    q.add(mk(log, 'a', { essential: true })); q.add(mk(log, 'p', { lane: 'par' }));
    expect(log).toEqual(['settle:a', 'settle:p']);
  });
  it('level reduced: only essential jobs play, shortened; the rest settle at once', () => {
    const { q, c } = setup('reduced'); const log: string[] = [];
    q.add(mk(log, 'skip')); q.add(mk(log, 'keep', { essential: true, ms: 800, reducedMs: 100 }));
    expect(log).toEqual(['settle:skip', 'run:keep']);
    c.tick(100); expect(log).toEqual(['settle:skip', 'run:keep', 'settle:keep']);
  });
  it('level switched to off while jobs wait: they settle without drawing', () => {
    const { q, c, set } = setup(); const log: string[] = [];
    q.add(mk(log, 'a')); q.add(mk(log, 'b')); set('off');
    c.tick(100); expect(log).toEqual(['run:a', 'settle:a', 'settle:b']);
  });
  it('overflow drops the least important waiting job and still settles it', () => {
    const { q } = setup('full', { maxWaiting: 2 }); const log: string[] = [];
    q.add(mk(log, 'run')); q.add(mk(log, 'w1', { prio: 5 })); q.add(mk(log, 'w2', { prio: 5 })); q.add(mk(log, 'w3', { prio: 9 }));
    expect(log).toContain('settle:w1'); expect(q.stats.dropped).toBe(1); expect(q.waiting()).toBe(2);
  });
  it('parallel lane starts at once, is limited, and does not block the sequence', () => {
    const { q, c } = setup('full', { maxParallel: 2 }); const log: string[] = [];
    q.add(mk(log, 'seq')); q.add(mk(log, 'p1', { lane: 'par' })); q.add(mk(log, 'p2', { lane: 'par' })); q.add(mk(log, 'p3', { lane: 'par' }));
    expect(log).toEqual(['run:seq', 'run:p1', 'run:p2', 'settle:p3']);
    c.tick(100); expect(q.busy()).toBe(false);
  });
  it('a job whose run() throws is settled and the queue keeps going', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add({ kind: 'x', ms: 50, run: () => { throw new Error('dom'); }, settle: () => log.push('settle:bad') });
    q.add(mk(log, 'ok')); c.tick(100);
    expect(log).toEqual(['settle:bad', 'run:ok', 'settle:ok']);
  });
});

describe('speed tiers, catch-up and tap-skip', () => {
  it('a tier caps the length of a job (quick 400 / standard 900 / cinematic 2000)', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add(mk(log, 'a', { tier: 'quick', ms: 5000 })); c.tick(399); expect(log).toEqual(['run:a']); c.tick(2); expect(log).toContain('settle:a');
    q.add(mk(log, 'b', { tier: 'cinematic', ms: 9000 })); c.tick(1999); expect(log).not.toContain('settle:b'); c.tick(2); expect(log).toContain('settle:b');
  });
  it('catch-up: with 3+ jobs waiting a cinematic job is cut to 900 ms and others to half', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add(mk(log, 'blk', { tier: 'quick', ms: 100 }));
    q.add(mk(log, 'big', { tier: 'cinematic', ms: 2000 }));
    for (const n of ['w1', 'w2', 'w3']) q.add(mk(log, n, { tier: 'standard', ms: 800 }));
    c.tick(100); expect(log).toContain('run:big');
    c.tick(899); expect(log).not.toContain('settle:big'); c.tick(2); expect(log).toContain('settle:big');
    c.tick(790); expect(log).not.toContain('settle:w1'); c.tick(15); expect(log).toContain('settle:w1'); // only 2 still wait -> below the threshold, full 800
  });
  it('without a backlog a cinematic job keeps its full length', () => {
    const { q, c } = setup(); const log: string[] = [];
    q.add(mk(log, 'big', { tier: 'cinematic', ms: 1500 })); c.tick(1499); expect(log).not.toContain('settle:big'); c.tick(2); expect(log).toContain('settle:big');
  });
  it('skipCinematic ends only a running cinematic job and settles it', () => {
    const { q } = setup(); const log: string[] = [];
    q.add(mk(log, 'q1', { tier: 'quick', ms: 300 })); expect(q.skipCinematic()).toBe(false); expect(log).toEqual(['run:q1']);
    q.skip(); const l2: string[] = [];
    q.add(mk(l2, 'cin', { tier: 'cinematic', ms: 1500 })); expect(q.skipCinematic()).toBe(true); expect(l2).toEqual(['run:cin', 'settle:cin']);
  });
  it('burst of 20 mixed events: every job settles exactly once and the total stays bounded', () => {
    const { q, c } = setup('full', { maxWaiting: 40 }); const settles = new Map<string, number>(); const tiers = ['quick', 'standard', 'cinematic'] as const;
    for (let i = 0; i < 20; i++) q.add({ kind: 'x', tier: tiers[i % 3], ms: 2000, run: () => {}, settle: () => settles.set('j' + i, (settles.get('j' + i) || 0) + 1) });
    c.tick(60000);
    expect(settles.size).toBe(20); expect([...settles.values()].every(n => n === 1)).toBe(true); expect(q.busy()).toBe(false);
  });
  it('burst total time with catch-up is far below the sum of the planned lengths', () => {
    const { q, c } = setup('full', { maxWaiting: 40 }); let done = 0;
    for (let i = 0; i < 20; i++) q.add({ kind: 'x', tier: 'cinematic', ms: 2000, run: () => {}, settle: () => { done++; } });
    c.tick(4 * 2000 + 16 * 900 + 100); expect(done).toBe(20); // planned 40 s; the first and the last 3 start with under 3 waiting (2000), the other 16 are caught up to 900
  });
});

describe('adaptive performance', () => {
  it('on a low device standard/cinematic jobs are cut to 60 %, quick jobs are untouched', () => {
    const { q, c } = setup('full', { perf: () => 'low' }); const log: string[] = [];
    q.add(mk(log, 's', { tier: 'standard', ms: 500 })); c.tick(299); expect(log).not.toContain('settle:s'); c.tick(2); expect(log).toContain('settle:s');
    q.add(mk(log, 'q', { tier: 'quick', ms: 300 })); c.tick(299); expect(log).not.toContain('settle:q'); c.tick(2); expect(log).toContain('settle:q');
  });
  it('governor steps down only after 3 slow samples in a row, one tier at a time, never up', () => {
    const g = createPerfGovernor('high');
    expect(g.feed(30)).toBe(null); expect(g.feed(30)).toBe(null); expect(g.feed(55)).toBe(null); // a good sample resets the run
    expect(g.feed(30)).toBe(null); expect(g.feed(30)).toBe(null); expect(g.feed(30)).toBe('mid');
    expect(g.feed(60)).toBe(null); expect(g.tier()).toBe('mid'); // fast again: stays on mid
    g.feed(20); g.feed(20); expect(g.feed(20)).toBe('low');
    for (let i = 0; i < 6; i++) expect(g.feed(5)).toBe(null); expect(g.tier()).toBe('low');
  });
  it('off and zero samples are ignored; reset starts again', () => {
    const g = createPerfGovernor('off'); for (let i = 0; i < 5; i++) expect(g.feed(10)).toBe(null);
    const h = createPerfGovernor('mid'); h.feed(0); h.feed(0); h.feed(0); expect(h.tier()).toBe('mid');
    h.feed(10); h.feed(10); h.feed(10); expect(h.tier()).toBe('low'); h.reset('high'); expect(h.tier()).toBe('high');
  });
});
