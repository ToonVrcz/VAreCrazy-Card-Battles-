// Adaptive performance (pure, no DOM). Fed with FPS samples taken WHILE animations play; when the frame rate stays low it
// advises one step down (high -> mid -> low). It never steps back up inside a match. Presentation only.

export type PerfTier = 'high' | 'mid' | 'low' | 'off';

export interface PerfOpts {
  /** FPS under this counts as a slow sample. Default 40 */
  slowFps?: number;
  /** This many slow samples in a row trigger a step down. Default 3 (= 3 s with 1 s samples) */
  needSlow?: number;
}

export const stepDown = (t: PerfTier): PerfTier => (t === 'high' ? 'mid' : t === 'mid' ? 'low' : t);

export function createPerfGovernor(start: PerfTier, o: PerfOpts = {}) {
  const slow = o.slowFps ?? 40, need = o.needSlow ?? 3;
  let tier = start, run = 0;
  return {
    tier: () => tier,
    /** Give one FPS sample (taken during animation). Returns the new tier when it changed, else null */
    feed(fps: number): PerfTier | null {
      if (tier === 'off' || tier === 'low' || !(fps > 0)) { run = 0; return null; }
      if (fps < slow) run++; else run = 0;
      if (run >= need) { run = 0; tier = stepDown(tier); return tier; }
      return null;
    },
    /** New match: start again from the device's own guess */
    reset(t: PerfTier) { tier = t; run = 0; },
  };
}
export type PerfGovernor = ReturnType<typeof createPerfGovernor>;
