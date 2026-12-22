// Asset loading plan (pure). Decides which optional board artwork to fetch in idle time at match start,
// so it is already cached when an element board spell changes the board. Never blocks a render; the CSS still falls back to the tint.

export const BOARD_ELEMENTS = ['alchemy', 'dark', 'earth', 'fire', 'holy', 'lightning', 'nature', 'poison', 'water', 'wind'] as const;

export interface PrefetchEnv { land: boolean; saveData?: boolean; effectiveType?: string | null; max?: number }

/** counts = how many cards of each element the player has (deck + hand + field). Returns at most `max` (default 2) image URLs, most common element first. */
export function planBoardPrefetch(counts: Record<string, number>, env: PrefetchEnv): string[] {
  if (env.saveData) return [];
  const et = env.effectiveType;
  if (et && et !== '4g') return []; // slow or unknown-slow connection: do not spend data
  const max = env.max ?? 2;
  const side = env.land ? 'land' : 'port';
  return (BOARD_ELEMENTS as readonly string[])
    .filter(e => (counts[e] || 0) > 0)
    .sort((a, b) => (counts[b] || 0) - (counts[a] || 0) || a.localeCompare(b))
    .slice(0, Math.max(0, max))
    .map(e => `/assets/board/${e}-${side}.jpg`);
}
