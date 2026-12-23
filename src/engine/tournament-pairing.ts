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

/** Fixed bracket of friendly rooms (owner 2026-12-23): one random draw at the start, then winners follow the lines. Returns the first-round slots in bracket order, in the
 *  standard seeding order of the next power of two, so the empty places (BYE) are spread out and never meet each other. */
export function seedBracket(players: string[], rnd: (n: number) => number): [string, string | null][] {
  const a = [...players];
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  let order = [1];
  while (order.length < a.length) { const n = order.length * 2; order = order.flatMap(s => [s, n + 1 - s]); }
  const out: [string, string | null][] = [];
  for (let i = 0; i < order.length; i += 2) out.push([a[order[i] - 1], a[order[i + 1] - 1] ?? null]);
  return out;
}

export interface RoundPlan { round: number; players: number; matches: number; byes: number; bestOf: 1 | 3 }

/** Every round of a `size`-player event: who is left, how many matches, how many byes (the odd one out), and the format. */
export function planTournament(size: number): RoundPlan[] {
  const rounds = roundCount(size), out: RoundPlan[] = [];
  let left = Math.max(1, Math.floor(size));
  for (let r = 1; r <= rounds; r++) {
    out.push({ round: r, players: left, matches: Math.floor(left / 2), byes: left % 2, bestOf: bestOfFor(r, rounds) });
    left = Math.ceil(left / 2);
  }
  return out;
}

/** The same overview for a fixed bracket: all BYEs are in round 1, later rounds are full. */
export function planBracket(size: number): RoundPlan[] {
  const rounds = roundCount(size), first = size - 2 ** (rounds - 1), out: RoundPlan[] = [];
  for (let r = 1; r <= rounds; r++) {
    const full = 2 ** (rounds - r);
    out.push({ round: r, players: r === 1 ? size : full * 2, matches: r === 1 ? first : full, byes: r === 1 ? full * 2 - size : 0, bestOf: bestOfFor(r, rounds) });
  }
  return out;
}

export interface TimeEstimate { rounds: number; maxMatches: number; firstOutMin: number; totalMin: [number, number] }

/** Rough minutes: each match = prep window + games (+ breaks between Bo3 games). `gameMin` is an assumed length of one game. Total = rounds run one after another. */
export function estimateTime(size: number, prepSec: number, betweenSec: number, gameMin: number): TimeEstimate {
  const plan = planTournament(size), prep = prepSec / 60, br = betweenSec / 60;
  const worst = (p: RoundPlan) => p.bestOf === 3 ? prep + 3 * gameMin + 2 * br : prep + gameMin;
  const best = (p: RoundPlan) => p.bestOf === 3 ? prep + 2 * gameMin + br : prep + gameMin;
  return { rounds: plan.length, maxMatches: plan.length, firstOutMin: worst(plan[0]),
    totalMin: [plan.reduce((s, p) => s + best(p), 0), plan.reduce((s, p) => s + worst(p), 0)] };
}
