/** Tournament pairing (pure). Owner rule 2026-12-15: pair at random every round; the odd player out gets a bye and meets the others in the next round. */

export const TOURNAMENT_SIZES = [4, 6, 8, 10, 12, 16, 18, 24, 32] as const;

/** Number of rounds for `players` entrants: each round halves the field, rounding up (a bye carries the odd one through). */
export function roundCount(players: number): number {
  let left = Math.max(1, Math.floor(players)), rounds = 0;
  while (left > 1) { left = Math.ceil(left / 2); rounds++; }
  return rounds;
}

/** Best-of for a 1-based round: the last two rounds are best of 3, earlier ones a single game. */
export function bestOfFor(round: number, rounds: number): 1 | 3 {
  return round >= rounds - 1 ? 3 : 1;
}

export interface Pairing { pairs: [string, string][]; bye: string | null }

/** Random pairing of `players`. `rnd(n)` returns an integer in [0, n). The bye (odd count only) goes to a random player who has not had one yet;
 *  only when everyone has had one does it go to anybody. The input array is never mutated. */
export function pairRound(players: string[], hadBye: ReadonlySet<string>, rnd: (n: number) => number): Pairing {
  const a = [...players];
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  let bye: string | null = null;
  if (a.length % 2 === 1) {
    const fresh = a.filter(p => !hadBye.has(p)), pool = fresh.length ? fresh : a;
    bye = pool[rnd(pool.length)];
    a.splice(a.indexOf(bye), 1);
  }
  const pairs: [string, string][] = [];
  for (let i = 0; i < a.length; i += 2) pairs.push([a[i], a[i + 1]]);
  return { pairs, bye };
}
