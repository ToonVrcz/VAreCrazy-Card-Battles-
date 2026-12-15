# Tournament System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin-run, scheduled single-elimination tournaments (4–32 players) played on the existing online rooms, with per-match deck windows, card-level limits, random per-round pairing with byes, time warnings, and admin-set Point/Coin prizes.

**Architecture:** A pure engine layer (`src/engine/tournament-*.ts`: pairing, deck rules, time steps) is unit-tested alone. A server layer (`src/server/tournament*.ts`) owns tables from migration 082, drives rounds lazily through `tick()` (no cron), and hooks into `Rooms.settle` next to the story-mode branch so tournament games never write `pvp_matches` or pay PvP Point. The client (`public/play.html`, `public/admin.html`) adds a feature-gated Tournament entry, pages, preparation screen and warning bar.

**Tech Stack:** TypeScript on Node, PGlite + vitest for tests, Supabase Postgres, vanilla JS/CSS pages, esbuild-generated `public/engine.js`.

**Spec:** `docs/superpowers/specs/2026-12-15-tournament-design.md` (approved by the owner 2026-12-15).

## Global Constraints

- Allowed sizes: 4, 6, 8, 10, 12, 16, 18, 24, 32 (minimum 4). Rounds = `ceil(log2(players))`; the last two rounds are Bo3 (first to 2), earlier rounds Bo1.
- Pairing: random every round; an odd player out gets a **bye**; nobody gets a second bye while someone has none; bye counts as a win (`result_reason='bye'`).
- Preparation window `prepSeconds`: default 300, admin range 60–900. Between-game window `betweenGameSeconds`: default 60, range 15–300, 0 = no change allowed. Server grace after a deadline: 5 s. Warning steps: windows > 60 s → 120/60/30 s left; windows ≤ 60 s → 30/10 s left; only steps smaller than the window.
- Card rules per tournament: `maxLevel` default 40 (choices 15/40/70/99), `banned` card ids, `maxEvoCards` default 15 (the game's `EVO_RULES.max`). Tournament rooms never use the auto-filled Evolution deck fallback.
- Tournament games: no `pvp_matches` row, no PvP Point, no pair-per-day counting. Prizes only through `tournament_prizes` (primary key `(tournament_id, player_id)`), ledger `kind='tournament'`.
- Feature flag key `tournament`, default OFF (same pattern as `story`); next migration number is **082**.
- UI: Thai text, card **names** (never ids) in messages, no needed button below the fold, portrait and landscape expose the same functions. All user text through `esc()`.
- Workflow: work on branch `feat/tournament` (create it from `docs/tournament-design`), send the owner a preview link after each UI task, **never merge to main or deploy until the owner says "Deploy"**. Deploy order when told: migration → edge function → merge/push → verify.
- These must keep passing after every task: `npx vitest run tests/csp-report-only.test.ts tests/xss-allowlist-lint.test.ts tests/xss-dom.test.ts tests/xss-guard.test.ts` (148 tests).

## Review Focus

1. Both players press Ready in the same instant → exactly one room is created (`room_code` set once), both get the same code.
2. A player reloads the page or reopens the app mid-match → `myMatch` returns the same room code and seat token (no second room, no lost seat).
3. `payPrizes` called twice, or the final settled twice → prizes paid once.
4. A player is removed / disqualified so that one player remains (or the opponent of a bye player leaves) → the tournament finishes with that champion instead of waiting forever.
5. A banned or over-level card reaches a game by any path: empty Evolution deck (no auto-fill), deck edited after a card was removed from the pool, or a tournament config changed after start (config is frozen at start).

---

## File Structure

- Create `src/engine/tournament-pairing.ts` — sizes, round count, best-of, `pairRound` (pure).
- Create `src/engine/tournament-rules.ts` — `CardRules`, `validateTournamentDeck` (pure; wraps `validateDeck` / `validateEvoDeck`).
- Create `src/engine/tournament-time.ts` — window ranges, grace, `warnSteps`, `dueStep` (pure; also used by the client through `public/engine.js`).
- Modify `src/play-entry.ts` — export the three engine modules to the browser bundle.
- Create `db/migrations/082_tournaments.up.sql` / `.down.sql`.
- Create `src/server/tournament-types.ts` — shared types.
- Create `src/server/tournament.ts` — player-facing class `Tournaments` (list, get, register, withdraw, checkIn, setDeck, ready, myMatch, tick).
- Create `src/server/tournament-flow.ts` — round drawing, match completion, walkovers, finishing (used by both classes and the settle hook).
- Create `src/server/tournament-admin.ts` — class `TournamentAdmin`.
- Create `src/server/tournament-settle.ts` — `settleTournament` hook.
- Create `src/server/tournament-prizes.ts` — `payPrizes`.
- Modify `src/server/rooms.ts` — `createTournamentRoom`, `startTournamentGame`, `buildGame(first?)`, `settle` branch, no auto Evolution fallback for tournament rooms.
- Modify `src/server/features.ts`, `src/server/api.ts`, `src/server/economy.ts` (profile trophies).
- Modify `public/play.html`, `public/admin.html`; regenerate `public/engine.js`.
- Tests: `tests/tournament-*.test.ts`, helper `tests/helpers/tournament-world.ts`.

---

### Task 1: Pairing module

**Files:**
- Create: `src/engine/tournament-pairing.ts`
- Test: `tests/tournament-pairing.test.ts`

**Interfaces:**
- Produces:
  - `export const TOURNAMENT_SIZES: readonly [4,6,8,10,12,16,18,24,32]`
  - `export function roundCount(players: number): number` → `ceil(log2(players))`
  - `export function bestOfFor(round: number, rounds: number): 1 | 3` (round is 1-based; Bo3 when `round >= rounds - 1`)
  - `export interface Pairing { pairs: [string, string][]; bye: string | null }`
  - `export function pairRound(players: string[], hadBye: ReadonlySet<string>, rnd: (n: number) => number): Pairing` — `rnd(n)` returns an integer in `[0, n)`.

- [ ] **Step 1: Write the failing tests**
  - `round sizes match the spec table for every allowed size`: simulate `n -> ceil(n/2)` for each size and assert the round counts are `{4:2, 6:3, 8:3, 10:4, 12:4, 16:4, 18:5, 24:5, 32:5}` and equal `roundCount(n)`.
  - `each round pairs every player exactly once`: for each size, ids `p1..pn`, `pairRound` returns pairs + at most one bye; the union is exactly the input with no repeats.
  - `even rounds have no bye, odd rounds have exactly one`.
  - `bye never goes to someone who already had one while another candidate exists`: `hadBye = all but one` → bye is that one; over 50 seeded runs.
  - `bye goes to a player who had one only when everyone had one`.
  - `bestOfFor`: `(1,3)→3`, `(1,2)→3`, `(2,3)→3`, `(3,3)→3`, `(1,4)→1`, `(2,4)→1`, `(3,4)→3`, `(4,4)→3`.
  - `deterministic with a fixed rnd`: same input + same `rnd` sequence gives the same pairing; input array is not mutated.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-pairing.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** the four exports in `src/engine/tournament-pairing.ts`. Fisher–Yates shuffle with `rnd` on a copy; choose the bye from the shuffled list's players without prior bye first.
- [ ] **Step 4: Run** the same command → PASS.
- [ ] **Step 5: Commit** `git add src/engine/tournament-pairing.ts tests/tournament-pairing.test.ts && git commit -m "feat(tournament): pairing with byes"`.

---

### Task 2: Card rules and time steps

**Files:**
- Create: `src/engine/tournament-rules.ts`, `src/engine/tournament-time.ts`
- Modify: `src/play-entry.ts`
- Test: `tests/tournament-rules.test.ts`

**Interfaces:**
- Consumes: `validateDeck`, `validateEvoDeck`, `EVO_RULES`, `CardDef` from `src/engine/deck-view.ts` / `src/engine/cards.ts`.
- Produces:
  - `export interface CardRules { maxLevel: number; banned: string[]; maxEvoCards: number }`
  - `export const DEFAULT_CARD_RULES: CardRules` = `{ maxLevel: 40, banned: [], maxEvoCards: 15 }`
  - `export function validateTournamentDeck(main: unknown, evo: unknown, byId: Map<string, CardDef>, owned: Map<string, number>, rules: CardRules): string | null` — Thai message naming the card, or `null`. Runs `validateDeck`, `validateEvoDeck`, then: any card in either deck with `level > rules.maxLevel` or an id in `rules.banned` fails; `evo.length > rules.maxEvoCards` fails. A missing/`null` evo deck is valid and stays empty.
  - `export function normalizeCardRules(x: unknown): CardRules` — clamps `maxLevel` to one of 15/40/70/99, `maxEvoCards` to `0..EVO_RULES.max`, `banned` to unique strings (max 200).
  - In `tournament-time.ts`: `export const PREP = { min: 60, max: 900, def: 300 }`, `export const BETWEEN = { min: 15, max: 300, def: 60 }`, `export const GRACE_MS = 5000`, `export function warnSteps(totalSec: number): number[]`, `export function dueStep(remainingSec: number, totalSec: number, lastShown: number | null): number | null` (returns the smallest step ≥ remaining that has not been shown yet, else `null`).

- [ ] **Step 1: Write the failing tests** (use `seedPool()` / `legalDeck()` from `tests/helpers/seed-pool.ts`; seed pool has Lv.15, 40 and 70 cards)
  - `default rules reject a Lv.70 form in the evo deck`: message contains the card name and `Lv.70`.
  - `Lv.40 form is accepted with defaults`; `maxLevel 15 rejects every evolved form`; `maxLevel 70 accepts Lv.70`.
  - `banned card is rejected in main and in evo deck`, message names the card (not the id).
  - `maxEvoCards 3 rejects 4 evo cards`.
  - `empty or null evo deck is valid and not auto-filled` (returns `null`).
  - `illegal main deck still fails with the normal validateDeck message`.
  - `normalizeCardRules clamps: maxLevel 50 → 40 default? ` assert `maxLevel 50` becomes `40`, `maxEvoCards 99` becomes `15`, duplicate banned ids collapse.
  - `warnSteps(300)=[120,60,30]`, `warnSteps(60)=[30,10]`, `warnSteps(15)=[10]`, `warnSteps(120)=[60,30]`.
  - `dueStep(119, 300, null)=120`; `dueStep(119, 300, 120)=null`; `dueStep(29, 300, 60)=30`; `dueStep(200, 300, null)=null`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-rules.test.ts` → FAIL.
- [ ] **Step 3: Implement** both modules. `dueStep` uses the steps of `warnSteps(totalSec)` and returns the smallest step `s` with `remaining <= s` and (`lastShown === null || s < lastShown`).
- [ ] **Step 4: Export** the new functions from `src/play-entry.ts`, regenerate the browser bundle with the command in CLAUDE.md line 30 (`npx esbuild src/play-entry.ts --bundle --format=iife --global-name=VCZE --minify --charset=utf8 --outfile=public/engine.js`), run the test file and the 4 XSS/CSP files → PASS.
- [ ] **Step 5: Commit** `src/engine/tournament-rules.ts src/engine/tournament-time.ts src/play-entry.ts public/engine.js tests/tournament-rules.test.ts`, message `feat(tournament): card rules and time steps`.

---

### Task 3: Migration 082

**Files:**
- Create: `db/migrations/082_tournaments.up.sql`, `db/migrations/082_tournaments.down.sql`
- Test: `tests/tournament-migration.test.ts`

**Interfaces:**
- Produces tables (all `ENABLE ROW LEVEL SECURITY`):
  - `tournaments(id uuid pk default gen_random_uuid(), name text not null, status text not null default 'draft', size int not null, config jsonb not null default '{}', rounds int, current_round int not null default 0, created_by text, created_at timestamptz default now(), started_at, finished_at, champion_player_id uuid)`; check `status in ('draft','registration','checkin','running','finished','cancelled')` and `size in (4,6,8,10,12,16,18,24,32)`.
  - `tournament_entries(tournament_id uuid refs tournaments on delete cascade, player_id uuid refs players on delete cascade, registered_at timestamptz default now(), checked_in_at timestamptz, deck jsonb, evo jsonb, had_bye boolean not null default false, status text not null default 'registered', final_place int, primary key (tournament_id, player_id))`; status check `registered|checked_in|active|eliminated|removed|dq|winner`.
  - `tournament_matches(id uuid pk default gen_random_uuid(), tournament_id uuid refs tournaments on delete cascade, round int not null, slot int not null, best_of int not null, p0 uuid, p1 uuid, status text not null default 'prep', game_no int not null default 1, wins int[] not null default '{0,0}', games jsonb not null default '[]', ready boolean[] not null default '{false,false}', room_code text, prep_deadline timestamptz, winner_player_id uuid, result_reason text, unique (tournament_id, round, slot))`; status check `prep|playing|done`; `result_reason` check `played|walkover|dq|admin|bye` or null.
  - `tournament_prizes(tournament_id uuid refs tournaments on delete cascade, player_id uuid refs players on delete cascade, place int not null, points int not null default 0, coin int not null default 0, paid_at timestamptz default now(), primary key (tournament_id, player_id))`.
  - `INSERT INTO feature_flags(key, enabled) VALUES ('tournament', false)`.
- Down migration drops the four tables and deletes the flag row.

- [ ] **Step 1: Write the failing test** (`migrateUp` on PGlite): `tables exist`; `flag tournament exists and is off`; `size 7 is rejected`; `duplicate entry (tournament, player) is rejected`; `duplicate prize row is rejected`; `unique (tournament, round, slot) enforced`; `down migration removes the tables` (run the down file text through `db.exec`).
- [ ] **Step 2: Run** `npx vitest run tests/tournament-migration.test.ts` → FAIL.
- [ ] **Step 3: Write** both SQL files following the style of `081_campaign_rewards.*` (header comment with the owner date).
- [ ] **Step 4: Run** the test and `npx vitest run tests/migrations*.test.ts` (existing migration tests, if any; otherwise the full `npx vitest run` once) → PASS.
- [ ] **Step 5: Commit** the three files, message `feat(tournament): migration 082 tables and flag`.

---

### Task 4: Types, test world, admin create/edit/open

**Files:**
- Create: `src/server/tournament-types.ts`, `src/server/tournament-admin.ts`, `tests/helpers/tournament-world.ts`
- Modify: `src/server/features.ts` (add `tournament` to `publicFlags`, add `setTournament(u, {enabled})` and `tournamentStatus(u)` mirroring the Story pair, audit key `feature.tournament`)
- Test: `tests/tournament-admin.test.ts`

**Interfaces:**
- Produces in `tournament-types.ts`: `Prize {points:number; coin:number}`, `TConfig {prizes:{first:Prize; second:Prize; semi:Prize; participation:Prize}; turnSec:number; prepSeconds:number; betweenGameSeconds:number; cardRules:CardRules; rulesText:string; plannedStart:string|null}`, `TStatus`, `TournamentRow`, `EntryRow`, `MatchRow`, `export function normalizeConfig(x: unknown): TConfig` (defaults from Global Constraints; clamps via `PREP` / `BETWEEN`; prizes are integers 0..1e6; `turnSec` clamped with the existing `TURN_RANGE`; `rulesText` ≤ 1000 chars).
- Produces `class TournamentAdmin { constructor(svc: CardService) }` with:
  - `create(u, b: {name: string; size: number; config?: unknown}): Promise<{id: string}>` — permission `users` (same as Story switch); size must be in `TOURNAMENT_SIZES`; status `draft`.
  - `update(u, id, b: {name?; size?; config?})` — only while `draft` or `registration`.
  - `open(u, id, stage: 'registration' | 'checkin')` — `draft→registration`, `registration→checkin` only.
  - `list(u)`, `get(u, id)` (with entries and matches).
  - every call writes `svc.audit(u, 'tournament.<action>', id, {...}, 'tournament')`.
- Produces test helper `tournamentWorld(n: number)` → `{ db, svc, admin, rooms, tour: Tournaments, ta: TournamentAdmin, players: {key: string; id: string; name: string}[], deck, evo }` — migrates, seeds the four card files like `tests/campaign-settle.test.ts`, creates `n` profiles each owning a legal deck (grant the Evolution forms needed with `eco.adminGrant`/inventory insert, same as existing room tests).

- [ ] **Step 1: Write the failing tests** (`tests/tournament-admin.test.ts`): `create rejects size 7 and 3`; `create accepts all nine sizes`; `non-admin cannot create (403)`; `config defaults: prep 300, between 60, maxLevel 40`; `config clamps prepSeconds 5 to 60 and 5000 to 900`; `update refused after check-in opened`; `open follows draft→registration→checkin only`; `feature flag tournament toggles via setTournament and shows in publicFlags`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-admin.test.ts` → FAIL.
- [ ] **Step 3: Implement** the types, `TournamentAdmin`, the two Features additions and the world helper.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Commit** `git add src/server/tournament-types.ts src/server/tournament-admin.ts src/server/features.ts tests/helpers/tournament-world.ts tests/tournament-admin.test.ts && git commit -m "feat(tournament): admin create/open and feature flag"`.

---

### Task 5: Register, withdraw, check-in, set-deck

**Files:**
- Create: `src/server/tournament.ts`
- Test: `tests/tournament-register.test.ts`

**Interfaces:**
- Consumes: `normalizeConfig`, `validateTournamentDeck`, `Economy.resolveRequired(pkey)`, `Economy.inventory(pid)`, `Rooms` pool loader (`loadPool`-equivalent used by `checkDecks`; extract a small public `Rooms.poolById(): Promise<Map<string, CardDef>>` if none is public).
- Produces `class Tournaments { constructor(svc: CardService) }`:
  - `list(pkey?: string): Promise<{ tournaments: { id; name; size; status; rounds; entries: number; plannedStart; prizes: TConfig['prizes']; mine: EntryRow['status'] | null }[] }>` — hides `draft`.
  - `register(pkey: string, id: string): Promise<{ ok: true }>` — only in `registration`/`checkin`; refuses when `entries >= size` (message "ทัวร์นาเมนต์เต็มแล้ว"); duplicate → 409.
  - `withdraw(pkey, id)` — before `running`; deletes the entry.
  - `checkIn(pkey, id, deck: unknown, evo: unknown)` — only in `checkin`; must be registered; validates with `validateTournamentDeck(deck, evo, byId, inventory, config.cardRules)`; stores `deck`, `evo`, `checked_in_at`, status `checked_in`; 400 with the validator's message on failure.
  - `setDeck(pkey, id, deck, evo)` — allowed while the player's match is in `prep` (Task 7 adds that rule) or while `checkin` for a checked-in entry; same validation.

- [ ] **Step 1: Write the failing tests**: `register adds an entry; second register 409`; `register refused in draft and when full`; `withdraw removes the entry before start`; `checkIn stores decks and marks checked_in`; `checkIn rejects a Lv.70 evo card with the card name in the message`; `checkIn rejects banned card`; `checkIn with empty evo keeps evo empty`; `checkIn refused outside the checkin stage`; `unknown profile key → 401`; `list hides draft and marks mine`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-register.test.ts` → FAIL.
- [ ] **Step 3: Implement** the four methods and `list`; all state changes in `db.transaction` with `SELECT … FOR UPDATE` on the tournament row.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Commit** `src/server/tournament.ts tests/tournament-register.test.ts`, message `feat(tournament): registration and check-in`.

---

### Task 6: Start and round drawing

**Files:**
- Create: `src/server/tournament-flow.ts`
- Modify: `src/server/tournament-admin.ts`
- Test: `tests/tournament-flow.test.ts`

**Interfaces:**
- Consumes: `pairRound`, `roundCount`, `bestOfFor`, `crypto.randomInt`.
- Produces in `tournament-flow.ts`:
  - `export async function drawRound(tx: Tx, tid: string, rnd?: (n: number) => number): Promise<{ finished: boolean }>` — takes the players still `active`, calls `pairRound` with the set of `had_bye` players, inserts `tournament_matches` rows (`slot` 0.., `best_of = bestOfFor(round, rounds)`, `prep_deadline = now() + prepSeconds`), writes the bye as a `done` match with `p1 null`, `winner_player_id`, `result_reason 'bye'` and sets `had_bye`; increments `current_round`. If only one active player remains it calls `finishTournament` and returns `{ finished: true }`.
  - `export async function finishTournament(tx: Tx, tid: string): Promise<void>` — sets `status='finished'`, champion, `final_place`s; calls `payPrizes` (Task 9; stub that is replaced there).
- `TournamentAdmin.start(u, id, o: { drop?: string[] }): Promise<{ players: number; rounds: number }>` — only from `checkin`; players = entries `checked_in` minus `drop`; the rest become `removed`; refuse `< 4` ("ผู้เล่นไม่ถึง 4 คน") and refuse a count not in `TOURNAMENT_SIZES` (message lists the allowed sizes so the admin can pass `drop`); sets `rounds`, status `running`, entries `active`, then `drawRound`.

- [ ] **Step 1: Write the failing tests** (`tournament-world(n)` + helper `checkInAll`):
  - `start refuses 3 players and refuses 7 checked in without drop`.
  - `start with 6 draws round 1: 3 matches, no bye, rounds = 3, best_of 1`.
  - `start with 4: rounds=2 and both rounds best_of 3` (draw round 1 and check its matches `best_of=3`).
  - `unchecked players are removed at start`.
  - `drawRound after round 1 finishes (6 players): 3 winners → 1 match + 1 bye, bye row done with result_reason 'bye' and had_bye true`.
  - `the second bye goes to someone else (10 players, rounds 2 and 3)`.
  - `drawRound with one active player finishes the tournament with that champion` (Review Focus 4).
  - `config is frozen after start: TournamentAdmin.update refuses` (Review Focus 5).
  - `start draws deterministically with an injected rnd` (same shuffle as Task 1 test).
- [ ] **Step 2: Run** `npx vitest run tests/tournament-flow.test.ts` → FAIL.
- [ ] **Step 3: Implement** `drawRound`, `finishTournament` (prize call is a no-op placeholder `await payPrizes(tx, tid)` imported from `tournament-prizes.ts`, created as an empty exported function now), and `start`.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Commit** `src/server/tournament-flow.ts src/server/tournament-admin.ts src/server/tournament-prizes.ts tests/tournament-flow.test.ts`, message `feat(tournament): start and per-round drawing`.

---

### Task 7: Preparation window, Ready, my-match, tick

**Files:**
- Modify: `src/server/tournament.ts`, `src/server/tournament-flow.ts`, `src/server/rooms.ts`
- Test: extend `tests/tournament-flow.test.ts` (new `describe('prep and ready')`)

**Interfaces:**
- Consumes: `GRACE_MS`, `Rooms.createTournamentRoom` (produced here).
- Produces:
  - `Rooms.createTournamentRoom(tx: Tx, o: { tid: string; matchId: string; players: [string, string]; decks: [SeatDeck, SeatDeck]; turnMs: number | null; gameNo: number }): Promise<string>` — inserts a `play_rooms` row with `status='playing'`, `is_public=true`, both tokens generated, `profiles`, `decks`, meta `{ ...newMeta(now, turnMs), matchId: randomUUID(), startedAt, kicked: [], tournament: { tid, matchId, gameNo } }`, state built with `buildGame(tx, row, …)`. For a room with `meta.tournament`, the Evolution deck passed in is used as given (empty stays empty): add the guard inside `buildGame` so the `auto(chains)` fallback is skipped when `row.tournament` is set. Returns the room code.
  - `Tournaments.ready(pkey, id): Promise<{ ok: true; started: boolean }>` — only while the player's match is `prep`; re-validates the saved deck with `validateTournamentDeck`; sets `ready[seat]=true`; when both are ready it creates the room (once; guard on `room_code IS NULL` under `FOR UPDATE`) and sets status `playing`.
  - `Tournaments.setDeck` additionally allowed while the player's match is `prep` (and refused when `playing`/`done`).
  - `Tournaments.myMatch(pkey, id): Promise<{ matchId: string; round: number; bestOf: number; gameNo: number; wins: number[]; status: 'prep'|'playing'|'done'; prepDeadline: string | null; opponent: string | null; ready: boolean[]; code: string | null; token: string | null; seat: 0 | 1 | null }>` — idempotent; `code/token/seat` only when the room exists; token is the seat's `play_rooms.tokens[seat]`.
  - `Tournaments.tick(id): Promise<void>` (public) — for each `prep` match whose `prep_deadline + GRACE_MS` has passed: both ready → create room; one ready → the other loses by walkover (`result_reason 'walkover'`); neither ready → the player who checked in first advances (`walkover`); then `completeMatch`. After a round's matches are all `done`, call `drawRound`. Called at the start of `get`, `myMatch`, `ready` and by the admin `get`.
  - `export async function completeMatch(tx: Tx, matchId: string, winner: string, reason: MatchRow['result_reason']): Promise<void>` in `tournament-flow.ts` — marks `done`, eliminates the loser (`final_place` computed in Task 9), and when the whole round is done calls `drawRound`.

- [ ] **Step 1: Write the failing tests** (6-player world, round 1 drawn):
  - `ready by one player does not start; ready by both creates exactly one room with is_public true and both seats' profiles`.
  - `both players press ready at the same time (Promise.all) → one room, same code for both` (Review Focus 1).
  - `myMatch returns the same code and token when called twice and after a fresh Tournaments instance` (Review Focus 2).
  - `setDeck in prep accepted; a Lv.70 evo card refused; after start of the game setDeck refused`.
  - `ready refused when the saved deck became illegal (card banned after save is impossible, so remove a card from the pool in the test)`.
  - `tick before the deadline + grace changes nothing; after it, the player who did not ready loses by walkover and the opponent advances`.
  - `tick with neither ready: the earlier checked_in_at advances`.
  - `tick when both are ready but the room was not made: creates the room`.
  - `when all round-1 matches are done, tick draws round 2 automatically`.
  - `tournament room has an empty evo deck when the player's evo deck is empty (no auto fill)` (Review Focus 5): read `play_rooms.state` extras length 0.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-flow.test.ts` → the new tests FAIL.
- [ ] **Step 3: Implement** `createTournamentRoom` (with the no-auto-evo guard), `ready`, `setDeck` extension, `myMatch`, `tick`, `completeMatch`. All under a transaction with `SELECT … FOR UPDATE` on the match row.
- [ ] **Step 4: Run** the file plus `npx vitest run tests/rooms*.test.ts` (existing room tests must still pass) → PASS.
- [ ] **Step 5: Commit** `src/server/rooms.ts src/server/tournament.ts src/server/tournament-flow.ts tests/tournament-flow.test.ts`, message `feat(tournament): prep window, ready, room creation, walkover`.

---

### Task 8: Settle hook, Bo3 and between-game window

**Files:**
- Create: `src/server/tournament-settle.ts`
- Modify: `src/server/rooms.ts`
- Test: `tests/tournament-settle.test.ts`

**Interfaces:**
- Produces:
  - `export async function settleTournament(tx: Tx, profiles: (string | null)[], g: Game, meta: RoomMeta & { tournament: { tid: string; matchId: string; gameNo: number } }): Promise<void>` — adds the game to `tournament_matches.games` (`{ gameNo, winnerSeat, reason, turns }`), increments `wins`; if a player reached `ceil(best_of/2)` wins (or a forfeit/walkover ended it) → `completeMatch(tx, matchId, winnerPid, 'played')`; else sets `game_no+1`, `status='prep'`, `ready=[false,false]`, `prep_deadline = now() + betweenGameSeconds` (when `betweenGameSeconds = 0` the next game is started immediately by the caller).
  - `Rooms.settle` branch placed right after the story branch: `if ((meta as any).tournament) { await settleTournament(tx, profiles, g, meta as any); return; }` — no `eco.award`, no `record`.
  - `Rooms.startTournamentGame(tx: Tx, code: string, o: { first: 0 | 1 }): Promise<void>` — rebuilds the game in the same room row like the rematch path (`rooms.ts` ≈ L430–445: new `newMeta`, new `matchId`, `status='playing'`, `version+1`), keeping tokens and profiles, `meta.tournament.gameNo+1`; `buildGame` gets an optional `first?: 0 | 1` argument (default `rnd(2)`).
  - In `Tournaments.ready` and `tick` (Task 7): when a between-game window ends or both are ready for `game_no > 1`, call `startTournamentGame` with `first` = seat of the previous game's loser; a missing player forfeits only that game (`wins` updated, next window opens, or match ends if the opponent then has enough wins).

- [ ] **Step 1: Write the failing tests** (use `forfeit(g, seat, 'left', meta)` from `src/engine/turn-timer.ts` through a helper `finishGame(world, code, winnerSeat)` that loads the room row, forfeits the loser, and calls the private settle path through `Rooms` act/leave — pick whichever public method (`leave`) finishes a game):
  - `Bo1 win completes the match and advances the winner; loser eliminated`.
  - `tournament game writes no pvp_matches row and no PvP points` (`players.points` unchanged, `pvp_matches` count 0) .
  - `Bo3: 1-0 opens the between-game window (status prep, game_no 2, ready false/false, prep_deadline ≈ now+60s)`.
  - `Bo3: next game starts after both ready; same room code; the previous loser has the first turn (state.active === seat of loser)`.
  - `Bo3: 2-0 finishes the match without a third game`.
  - `Bo3: a player who is not ready when the between-game window ends loses that game only (wins 0-1 → 0-2 ends)`.
  - `betweenGameSeconds 0: next game starts immediately and setDeck is refused`.
  - `a Bo3 final decided 2-1 pays nothing yet but marks the champion` (champion set by `finishTournament`).
  - `story and normal PvP settle are unchanged` — rerun `tests/campaign-settle.test.ts` and the room reward tests.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-settle.test.ts` → FAIL.
- [ ] **Step 3: Implement** the hook, `startTournamentGame`, `first` argument, and the between-game branch in `ready` / `tick`.
- [ ] **Step 4: Run** `npx vitest run tests/tournament-settle.test.ts tests/campaign-settle.test.ts tests/rooms*.test.ts` → PASS.
- [ ] **Step 5: Commit** `src/server/tournament-settle.ts src/server/rooms.ts src/server/tournament.ts tests/tournament-settle.test.ts`, message `feat(tournament): settle hook, Bo3, between-game window`.

---

### Task 9: Prizes, places and trophy

**Files:**
- Modify: `src/server/tournament-prizes.ts`, `src/server/tournament-flow.ts`, `src/server/economy.ts`
- Test: `tests/tournament-prizes.test.ts`

**Interfaces:**
- Produces:
  - `export async function payPrizes(tx: Tx, tid: string): Promise<void>` — places: champion 1, runner-up 2, losers of round `rounds-1` get place 3 (both share the `semi` prize), participation prize to every other entry that played at least one match (a bye alone does not count). Inserts `tournament_prizes` with `ON CONFLICT DO NOTHING`; only rows actually inserted add `players.points` / `players.vrcoin` and an `economy_ledger` row `kind='tournament'`, `ref=<tid>`.
  - `completeMatch` assigns `entries.final_place` to the loser when it is a semi-final or final loser.
  - `Economy` profile payload gains `trophies: { tournamentId: string; name: string; place: 1 }[]` derived from `tournament_prizes` where `place = 1` (latest 10).

- [ ] **Step 1: Write the failing tests**: `champion, runner-up, semi losers and participants get the configured amounts`; `zero-amount prizes create no ledger row`; `payPrizes twice pays once` and `settling the final twice pays once` (Review Focus 3); `a bye-only player gets no participation prize`; `4-player tournament: both round-1 losers get the semi prize`; `profile shows the trophy for the champion only`; `ledger rows are kind tournament and are not counted by the story daily cap or pair-per-day limit`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-prizes.test.ts` → FAIL.
- [ ] **Step 3: Implement** `payPrizes`, final-place assignment and the profile field.
- [ ] **Step 4: Run** the file and `npx vitest run tests/economy*.test.ts` → PASS.
- [ ] **Step 5: Commit** the changed files, message `feat(tournament): prizes, places and trophy`.

---

### Task 10: Admin overrides

**Files:**
- Modify: `src/server/tournament-admin.ts`
- Test: `tests/tournament-overrides.test.ts`

**Interfaces:**
- Produces on `TournamentAdmin`:
  - `remove(u, id, playerId)` — before start: entry `removed`; during a running tournament: same as `disqualify`.
  - `disqualify(u, id, playerId)` — status `dq`; an unfinished match of the player is completed for the opponent (`result_reason 'dq'`), a running room is forfeited through the normal settle path; a player already eliminated is only marked.
  - `setResult(u, matchId, winnerPlayerId)` — `result_reason 'admin'`, finishes any room, calls `completeMatch`.
  - `extend(u, matchId, seconds: number)` — allowed 30..900; adds to `prep_deadline` of a `prep` match.
  - `cancel(u, id)` — status `cancelled`, running rooms forfeited, no prizes.
  - `live(u, id)` — running matches with countdown seconds, who is not ready, room code.
  - `entries(u, id)` — each entry with `deckValid: boolean` and `reason: string | null` re-validated against the current pool and the tournament's rules.
  - Every method audits.

- [ ] **Step 1: Write the failing tests**: `remove before start`; `dq in prep gives the opponent the win and draws the next round when the round is done`; `dq of a bye player who is in a later round`; `dq leaving one player finishes the tournament with that champion` (Review Focus 4, 3-player round with two dq); `dq during a playing room forfeits the game and completes the match`; `setResult by admin completes the match and advances`; `extend moves prep_deadline by the given seconds and refuses 10 and 5000`; `cancel stops everything and pays nothing`; `entries shows deckValid=false after a card is removed from the pool`; `all methods need the users permission`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-overrides.test.ts` → FAIL.
- [ ] **Step 3: Implement** the methods using `completeMatch` / `finishTournament` and the `Rooms` leave/forfeit path for running rooms.
- [ ] **Step 4: Run** the file and `tests/tournament-*.test.ts` → PASS.
- [ ] **Step 5: Commit** `src/server/tournament-admin.ts tests/tournament-overrides.test.ts`, message `feat(tournament): admin overrides`.

---

### Task 11: HTTP routes

**Files:**
- Modify: `src/server/api.ts`
- Test: `tests/tournament-api.test.ts`

**Interfaces:**
- Consumes: `Tournaments`, `TournamentAdmin`, `Features`.
- Produces routes (player routes use the player key header exactly like `/api/play/story`, and return 404 `{error:'ทัวร์นาเมนต์ยังไม่เปิด'}` when the flag is off unless the `x-tournament-preview: 1` header is sent):
  - `GET /api/play/tournaments` → `list(pkey)`
  - `GET /api/play/tournaments/:id` → `get(pkey, id)` (includes `now` server time ms, rounds with matches, my entry, my match from `myMatch`)
  - `POST /api/play/tournaments/:id/(register|withdraw|checkin|deck|ready)` → matching methods; `checkin` and `deck` take `{deck, evo}`
  - `GET /api/play/tournaments/:id/my-match` → `myMatch`
  - Admin (all `need(u, 'users')` through the class): `GET|POST /api/admin/tournaments`, `GET|PUT /api/admin/tournaments/:id`, `POST /api/admin/tournaments/:id/(open|start|cancel)`, `POST .../remove|dq` with `{playerId}`, `POST /api/admin/tournament-matches/:mid/(result|extend)`, `GET /api/admin/tournaments/:id/(entries|live)`, `GET|PUT /api/admin/tournament-flag`.
- `src/edge/index.ts` already forwards to `dispatch`, so no change there (verify in the test by calling `dispatch`).

- [ ] **Step 1: Write the failing tests** with the same `dispatch` harness used in `tests/campaign-api.test.ts`: `flag off → 404 for players, preview header → 200`; `list/get/register/checkin/ready happy path over HTTP`; `admin create → open → start over HTTP`; `player cannot call admin routes (401/403)`; `bad uuid in the path → 404`; `body larger than the normal limit is refused like other routes`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-api.test.ts` → FAIL.
- [ ] **Step 3: Implement** the routes next to the story routes in `api.ts`, one regex per family, same error handling.
- [ ] **Step 4: Run** the file and `npx vitest run tests/campaign-api.test.ts tests/admin.test.ts` → PASS.
- [ ] **Step 5: Commit** `src/server/api.ts tests/tournament-api.test.ts`, message `feat(tournament): HTTP routes`.

---

### Task 12: Player pages — entry, list, detail, bracket

**Files:**
- Modify: `public/play.html`
- Test: `tests/tournament-ui-lint.test.ts` (uses `tests/helpers/html-lint.ts`)

**Interfaces:**
- Consumes: the Task 11 routes, `esc()`, existing `API()` helper, the `data-story` / `body.storyon` gating pattern (new `data-tourney`, `body.tourneyon`, preview via `?tournament=1` and `localStorage vcz_tourney_on`, header `x-tournament-preview`).
- Produces functions in `play.html`: `tourneyList()`, `tourneyView(id)`, `bracketHtml(t)`, `tourneyAction(t)` (returns the one big button: Register / Check in / Go to my match / Watch / Withdraw).
- Behaviour: Lobby (landscape and `pvLobby` portrait) gets a **Tournament** button shown only when the flag is on, with a "Your match" badge when `myMatch.status` is `prep`/`playing`. The detail page has the big action button and the prize/limits summary at the top (no scrolling to reach it); the bracket shows finished rounds + current round, my path highlighted, `BYE` labels, a Watch button on `playing` matches that calls the existing spectate flow with `room_code`; a note "รอบถัดไปสุ่มเมื่อรอบนี้จบ". Poll the detail every 3 s while open. All strings through `esc()`; card names, not ids.

- [ ] **Step 1: Write the failing test**: `play.html passes the html lint`; `tournament button is hidden without the flag (rule exists: body:not(.tourneyon) [data-tourney]{display:none!important})`; `every text interpolation in the tournament functions goes through esc()` (regex check over the function bodies, same style as `xss-guard.test.ts`).
- [ ] **Step 2: Run** `npx vitest run tests/tournament-ui-lint.test.ts` → FAIL.
- [ ] **Step 3: Implement** the lobby button (both layouts), list page, detail page and bracket using the existing `pv*` page frame for portrait and the modal frame for landscape.
- [ ] **Step 4: Verify** the test file and the 4 XSS/CSP files pass; then run the page with a mock server (`/home/claude/work/withsrv.sh`) and screenshot portrait 390×844 and landscape 844×390 for: lobby with the button, list, detail while registering, detail with a 6-player bracket. Confirm the big action button is visible without scrolling in both.
- [ ] **Step 5: Commit** `public/play.html tests/tournament-ui-lint.test.ts`, message `feat(tournament): player pages`. Push the branch and send the owner the preview link (`https://varecrazy-card-battles-git-feat-tournament-toonvrcz.vercel.app/play?tournament=1`) with the screenshots.

---

### Task 13: Preparation screen, deck editing with limits, warnings

**Files:**
- Modify: `public/play.html`
- Test: extend `tests/tournament-ui-lint.test.ts`

**Interfaces:**
- Consumes: `VCZE.warnSteps`, `VCZE.dueStep`, `VCZE.validateTournamentDeck` from `public/engine.js`; routes `my-match`, `deck`, `ready`.
- Produces: `tourneyPrep(id)` screen (countdown computed from server `prepDeadline` minus `now` offset measured at fetch time, deck summary, **Edit deck** button opening the normal deck editor with a tournament banner and red marks on cards that break `cardRules` (card names), opponent name, Ready button, Bo3 score); `tourneyBar()` sticky top bar on every page while the player has a `prep` match (countdown + "ไปที่แมตช์" button; appears immediately and again at each warning step); `warnOnce(step)` shows the banner (red at ≤30 s), `navigator.vibrate(120)` when available, and a short beep through WebAudio unless muted (mute toggle stored in `localStorage` with try/catch). Banner text states what is missing ("ยังไม่ได้กด Ready" / "เด็คยังไม่ผ่านกติกา"). When both are ready or the room exists the screen hands over to the existing room screen using `code/token/seat` from `my-match`; between Bo3 games the same screen returns.

- [ ] **Step 1: Write the failing tests**: `prep screen has Ready and Edit deck buttons in the first screenful (markup order check)`; `tourneyBar exists in both landscape and portrait frames`; `warn banner text strings present`; `no inline event handler strings with unescaped values`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-ui-lint.test.ts` → new tests FAIL.
- [ ] **Step 3: Implement** the screen, bar and warnings; the deck editor receives `cardRules` and marks forbidden cards; clicking Ready first calls `deck` when the editor changed anything.
- [ ] **Step 4: Verify**: the lint test, the 4 XSS/CSP files, then with the mock server fake `my-match` responses to screenshot: prep screen at 300 s, at 25 s (red banner), with the sticky bar on the Collection page, in portrait and landscape; check `warnOnce` fires once per step by driving a fake clock in the browser test script.
- [ ] **Step 5: Commit** `public/play.html tests/tournament-ui-lint.test.ts`, message `feat(tournament): prep screen, deck limits, time warnings`. Send the owner the preview link and screenshots.

---

### Task 14: Admin page

**Files:**
- Modify: `public/admin.html`
- Test: extend `tests/tournament-ui-lint.test.ts`

**Interfaces:**
- Consumes: Task 11 admin routes; the pattern of `storyPage()` (≈ L343) and the sidebar list near L461.
- Produces: sidebar item "🏆 Tournament" → `tournamentPage()` with: list of tournaments, a create form (name, size select of the nine sizes, `prepSeconds`, `betweenGameSeconds`, turn seconds, prizes first/second/semi/participation as Point+Coin, highest card level select 15/40/70/99 default 40, banned cards picker showing card **names**, Evolution deck max, rules text), the feature switch (like `#ste`), and for the selected tournament: state buttons (Open registration, Open check-in, Start with a drop list when the count is not an allowed size, Cancel), entries table with deck-valid mark and Remove/DQ, live panel (auto-refresh 3 s) with countdown, not-ready names, `+1` / `+3` minute buttons, Set result.

- [ ] **Step 1: Write the failing tests**: `admin.html passes html lint`; `sidebar contains the Tournament item`; `all interpolations use the escaping helper used in admin.html`.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-ui-lint.test.ts` → new tests FAIL.
- [ ] **Step 3: Implement** the page.
- [ ] **Step 4: Verify** with the mock server: create → open → check-in → start flow screenshot at 1280 px and 390 px widths.
- [ ] **Step 5: Commit** `public/admin.html tests/tournament-ui-lint.test.ts`, message `feat(tournament): admin page`. Send the owner the preview link.

---

### Task 15: End-to-end run and release notes

**Files:**
- Create: `tests/tournament-e2e.test.ts`
- Modify: `CLAUDE.md` (short "Tournament" section: tables, flag, files, how settle hooks in, deploy order), `docs/superpowers/specs/2026-12-15-tournament-design.md` (status line → "implemented, awaiting Deploy")

**Interfaces:** consumes everything above; produces the proof the whole flow works.

- [ ] **Step 1: Write the test** `full tournaments finish through the service layer`: for sizes 6, 8 and 10 — admin create/open/start, all players check in, then loop: every `prep` match gets both players ready, the room is finished by forfeiting a seat chosen by a seeded rnd (for Bo3 matches play games until a player has 2 wins), `tick`. Assert: tournament `finished`, exactly one champion, prizes paid once and totals equal the configured amounts, every player appears in at most one match per round, byes are at most one per round and nobody got two while others had none, no `pvp_matches` rows, `players.points` changed only by prizes.
- [ ] **Step 2: Run** `npx vitest run tests/tournament-e2e.test.ts` → FAIL until all tasks are merged; fix any gaps found in the earlier modules (add a regression test beside the module you fix).
- [ ] **Step 3: Run the whole suite** `npx vitest run` → all PASS; run the four XSS/CSP files separately → 148 passed.
- [ ] **Step 4: Update** `CLAUDE.md` and the spec status line; push the branch; send the owner a final preview link and a Thai summary (what works, what is not in this version, where the switch is). **Stop here and wait for "Deploy".**
- [ ] **Step 5: Commit** `tests/tournament-e2e.test.ts CLAUDE.md docs/superpowers/specs/2026-12-15-tournament-design.md`, message `test(tournament): end-to-end run; docs`.
