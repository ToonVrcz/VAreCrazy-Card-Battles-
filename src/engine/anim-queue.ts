// Animation controller (pure, no DOM, no game state). Presentation only: a job never changes the game,
// it only draws an overlay. Whatever happens (skip, cancel, "off", overflow), every job's settle() runs exactly once,
// so the screen always ends on the real game state and PvP results can never depend on animation.
//
// Levels: full = everything, reduced = only jobs marked essential (shortened), off = nothing is drawn (settle at once).

export type AnimLevel = 'full' | 'reduced' | 'off';

/** vcz_anim wins; else the old Eco switch (vcz_eco=1) means "off"; else the OS "reduce motion" means "reduced"; else full. */
export function resolveLevel(stored: string | null | undefined, legacyEco: string | null | undefined, osReduced: boolean): AnimLevel {
  if (stored === 'full' || stored === 'reduced' || stored === 'off') return stored;
  if (legacyEco === '1') return 'off';
  return osReduced ? 'reduced' : 'full';
}

export const nextLevel = (l: AnimLevel): AnimLevel => (l === 'full' ? 'reduced' : l === 'reduced' ? 'off' : 'full');

/** Speed tiers (owner/Ball 2026-12-22): quick 0.1-0.4 s, standard 0.4-0.9 s, cinematic 1-2 s. Targets, tune after real-device tests. */
export type AnimTier = 'quick' | 'standard' | 'cinematic';
export const TIER_CAP_MS: Record<AnimTier, number> = { quick: 400, standard: 900, cinematic: 2000 };
/** Priority classes, higher plays first among waiting jobs. An unset prio stays 5 (old behaviour). */
export const PRIO = { result: 9, cinematic: 8, combat: 6, move: 4, ambient: 2 } as const;

export interface AnimJob {
  /** Same key is played at most once (use the engine event id) */
  key?: string;
  kind: string;
  /** Higher plays earlier among waiting jobs. Default 5 */
  prio?: number;
  /** Speed tier: caps the length (quick 400, standard 900, cinematic 2000 ms) and decides catch-up shortening. No tier = old cap (maxJobMs) */
  tier?: AnimTier;
  /** Planned length in ms (capped by the queue) */
  ms: number;
  /** Plays in "reduced" mode (shortened to reducedMs). Others are skipped there. Default false */
  essential?: boolean;
  reducedMs?: number;
  /** 'seq' (default) plays one after another; 'par' starts at once next to the sequence (floats, small badges) */
  lane?: 'seq' | 'par';
  /** Start drawing. Must only touch overlay elements */
  run: () => void;
  /** Remove the overlay / make sure the final state is shown. Called exactly once, always */
  settle: () => void;
}

export interface Timer { set(fn: () => void, ms: number): unknown; clear(h: unknown): void }

export interface AnimQueueOpts {
  level: () => AnimLevel;
  timer?: Timer;
  /** Hard cap for one job (ms). Default 1500 */
  maxJobMs?: number;
  /** Waiting jobs above this are dropped (lowest prio first, settle called). Default 12 */
  maxWaiting?: number;
  /** Parallel jobs running at once. Default 6 */
  maxParallel?: number;
  /** How many keys are remembered for dedupe. Default 400 */
  seenCap?: number;
  /** Catch-up: when this many jobs are still waiting as a job starts, cinematic jobs are cut to the standard length and the others to half. Default 3 */
  catchUpAt?: number;
  /** Device tier now (gfx.js: high/mid/low/off). On 'low' standard and cinematic jobs are shortened to 60 %. Default 'high' */
  perf?: () => 'high' | 'mid' | 'low' | 'off';
}

const realTimer: Timer = { set: (fn, ms) => setTimeout(fn, ms), clear: h => clearTimeout(h as any) };

interface Live { job: AnimJob; handle: unknown; done: boolean }

export function createAnimQueue(o: AnimQueueOpts) {
  const timer = o.timer ?? realTimer;
  const maxJob = o.maxJobMs ?? 1500, maxWait = o.maxWaiting ?? 12, maxPar = o.maxParallel ?? 6, seenCap = o.seenCap ?? 400, catchUp = o.catchUpAt ?? 3;
  const waiting: AnimJob[] = [];
  const par = new Set<Live>();
  let cur: Live | null = null;
  const seen = new Set<string>();
  const stats = { played: 0, skipped: 0, dropped: 0 };

  const settleOnce = (j: AnimJob) => { try { j.settle(); } catch { /* an overlay problem must never break the game */ } };
  const lenOf = (j: AnimJob, lvl: AnimLevel, lane: 'seq' | 'par') => {
    let ms = lvl === 'reduced' ? (j.reducedMs ?? Math.round(j.ms / 2)) : j.ms;
    ms = Math.min(j.tier ? TIER_CAP_MS[j.tier] : maxJob, ms);
    if (j.tier && j.tier !== 'quick' && o.perf && o.perf() === 'low') ms = Math.round(ms * 0.6);
    if (lane === 'seq' && waiting.length >= catchUp) ms = j.tier === 'cinematic' ? Math.min(ms, TIER_CAP_MS.standard) : Math.round(ms / 2); // many waiting: catch up
    return Math.max(0, ms);
  };

  function finish(l: Live, count: boolean) {
    if (l.done) return; l.done = true; timer.clear(l.handle);
    settleOnce(l.job); if (count) stats.played++;
    if (cur === l) { cur = null; pump(); }
    par.delete(l);
  }

  function start(j: AnimJob, lvl: AnimLevel, lane: 'seq' | 'par') {
    const l: Live = { job: j, handle: null, done: false };
    if (lane === 'seq') cur = l; else par.add(l);
    try { j.run(); } catch { finish(l, false); return; }
    l.handle = timer.set(() => finish(l, true), lenOf(j, lvl, lane));
  }

  function pump() {
    while (!cur && waiting.length) {
      let bi = 0;
      for (let i = 1; i < waiting.length; i++) if ((waiting[i].prio ?? 5) > (waiting[bi].prio ?? 5)) bi = i; // stable: first of equal prio wins
      const j = waiting.splice(bi, 1)[0];
      const lvl = o.level();
      if (lvl === 'off' || (lvl === 'reduced' && !j.essential)) { settleOnce(j); stats.skipped++; continue; }
      start(j, lvl, 'seq');
    }
  }

  function add(j: AnimJob): boolean {
    if (j.key) {
      if (seen.has(j.key)) return false;
      seen.add(j.key); if (seen.size > seenCap) seen.delete(seen.values().next().value as string);
    }
    const lvl = o.level();
    if (lvl === 'off' || (lvl === 'reduced' && !j.essential)) { settleOnce(j); stats.skipped++; return false; }
    if ((j.lane ?? 'seq') === 'par') {
      if (par.size >= maxPar) { settleOnce(j); stats.dropped++; return false; }
      start(j, lvl, 'par'); return true;
    }
    waiting.push(j);
    while (waiting.length > maxWait) { // overflow: drop the least important waiting job (oldest of the lowest prio)
      let wi = 0;
      for (let i = 1; i < waiting.length; i++) if ((waiting[i].prio ?? 5) < (waiting[wi].prio ?? 5)) wi = i;
      settleOnce(waiting.splice(wi, 1)[0]); stats.dropped++;
    }
    pump();
    return true;
  }

  /** Skip everything now (button / tap / new turn): running + waiting jobs settle at once */
  function skip() {
    const w = waiting.splice(0); for (const j of w) { settleOnce(j); stats.skipped++; }
    if (cur) finish(cur, false);
    for (const l of [...par]) finish(l, false);
  }

  /** Tap shortcut: end only a running cinematic job (the overlay is removed by its settle). Returns true if one was running */
  function skipCinematic(): boolean { if (cur && cur.job.tier === 'cinematic') { finish(cur, false); return true; } return false; }

  return { add, skip, skipCinematic, stats, busy: () => !!cur || waiting.length > 0 || par.size > 0, waiting: () => waiting.length };
}

export type AnimQueue = ReturnType<typeof createAnimQueue>;
