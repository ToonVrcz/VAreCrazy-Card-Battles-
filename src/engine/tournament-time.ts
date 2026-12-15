/** Tournament match windows (pure; the client reuses this through public/engine.js). */
export const PREP = { min: 60, max: 900, def: 300 } as const;           // seconds to change deck + press Ready before a match
export const BETWEEN = { min: 15, max: 300, def: 60 } as const;         // seconds between the games of a best-of-3 (0 = deck changes not allowed)
export const GRACE_MS = 5000;                                           // the server accepts a Ready / deck change this long after the deadline

/** Seconds-left marks at which a warning is shown. Windows over 60 s: 120/60/30; windows of 60 s or less: 30/10. Only marks smaller than the window. */
export function warnSteps(totalSec: number): number[] {
  return (totalSec > 60 ? [120, 60, 30] : [30, 10]).filter(s => s < totalSec);
}

/** The warning mark to show now: the smallest mark that is >= the remaining seconds and smaller than the last one shown; null when none is due. */
export function dueStep(remainingSec: number, totalSec: number, lastShown: number | null): number | null {
  const due = warnSteps(totalSec).filter(s => remainingSec <= s && (lastShown === null || s < lastShown));
  return due.length ? Math.min(...due) : null;
}
