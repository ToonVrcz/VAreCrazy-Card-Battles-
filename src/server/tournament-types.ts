import { type CardRules, normalizeCardRules } from '../engine/tournament-rules.ts';
import { PREP, BETWEEN } from '../engine/tournament-time.ts';
import { TURN_RANGE } from '../engine/turn-timer.ts';

export interface Prize { points: number; coin: number }
export interface TConfig {
  prizes: { first: Prize; second: Prize; semi: Prize; participation: Prize };
  turnSec: number | null;          // seconds per turn in tournament rooms (null = the game's default)
  prepSeconds: number;             // deck + Ready window before every match
  betweenGameSeconds: number;      // deck + Ready window between the games of a best-of-3 (0 = no change allowed)
  cardRules: CardRules;
  rulesText: string;
  plannedStart: string | null;     // informational only
}
export type TStatus = 'draft' | 'registration' | 'checkin' | 'running' | 'finished' | 'cancelled';
export type EntryStatus = 'registered' | 'checked_in' | 'active' | 'eliminated' | 'removed' | 'dq' | 'winner';
export type MatchStatus = 'prep' | 'playing' | 'done';
export type ResultReason = 'played' | 'walkover' | 'dq' | 'admin' | 'bye';
export interface TournamentRow { kind?: 'official' | 'friendly'; season?: string | null; host_player_id?: string | null; id: string; name: string; status: TStatus; size: number; config: TConfig; rounds: number | null; current_round: number; created_by: string | null; created_at: string; started_at: string | null; finished_at: string | null; champion_player_id: string | null }
export interface EntryRow { tournament_id: string; player_id: string; registered_at: string; checked_in_at: string | null; deck: string[] | null; evo: string[] | null; had_bye: boolean; status: EntryStatus; final_place: number | null }
export interface MatchRow { id: string; tournament_id: string; round: number; slot: number; best_of: 1 | 3; p0: string | null; p1: string | null; status: MatchStatus; game_no: number; wins: number[]; games: { gameNo: number; winnerSeat: number | null; reason: string | null; turns: number }[]; ready: boolean[]; room_code: string | null; prep_deadline: string | null; winner_player_id: string | null; result_reason: ResultReason | null }

const int = (x: unknown, lo: number, hi: number, def: number) => { const n = Number(x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.trunc(n))) : def; };
const prize = (x: any): Prize => ({ points: int(x?.points, 0, 1e6, 0), coin: int(x?.coin, 0, 1e6, 0) });

/** Clamps and fills every tournament setting (defaults from the spec). Anything unknown is dropped. */
export function normalizeConfig(x: unknown): TConfig {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, any>, pz = o.prizes ?? {};
  const between = Number(o.betweenGameSeconds);
  return {
    prizes: { first: prize(pz.first), second: prize(pz.second), semi: prize(pz.semi), participation: prize(pz.participation) },
    turnSec: o.turnSec === undefined || o.turnSec === null || o.turnSec === '' ? null : int(o.turnSec, TURN_RANGE.minMs / 1000, TURN_RANGE.maxMs / 1000, 90),
    prepSeconds: int(o.prepSeconds, PREP.min, PREP.max, PREP.def),
    betweenGameSeconds: o.betweenGameSeconds === undefined || o.betweenGameSeconds === null || !Number.isFinite(between) ? BETWEEN.def : between <= 0 ? 0 : int(between, BETWEEN.min, BETWEEN.max, BETWEEN.def),
    cardRules: normalizeCardRules(o.cardRules),
    rulesText: String(o.rulesText ?? '').slice(0, 1000),
    plannedStart: typeof o.plannedStart === 'string' && o.plannedStart ? o.plannedStart.slice(0, 40) : null,
  };
}
