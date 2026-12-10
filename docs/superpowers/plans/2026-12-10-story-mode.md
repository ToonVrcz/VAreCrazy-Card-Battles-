# Story Mode (Follow You) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Story Mode in `/play`: lobby button, story select, visual-novel scenes, and server-refereed duels against scripted enemies using the player's own deck, paying 10 Point per win up to 100 Point per Bangkok day.

**Architecture:** The story is a JSON script in the repo (`db/story/follow-you.json`, bundled into the edge function by esbuild). A story duel is a normal `play_rooms` row whose seat 1 is a server-driven bot (`botPick`), so the existing room view, polling, timers and battle UI are reused and the result can only be decided on the server. Progress is one row per cleared duel; Points use `economy_ledger` kind `story`; items are derived from cleared duels. The scene/duel walking logic is a pure module in `src/engine` (bundled into `public/engine.js`) so it can be unit-tested; `play.html` only renders it.

**Tech Stack:** TypeScript, Supabase Postgres + edge function, Vercel static `public/`, vanilla JS in `public/play.html`, vitest + PGlite.

**Spec:** `docs/superpowers/specs/2026-12-10-story-mode-design.md` (owner-approved 2026-12-10). Deviation from the spec's text, same intent: no separate `story_matches` table; the duel is a `play_rooms` row (`meta.campaign`) because that reuses timers, views and the battle UI. Code uses the word **campaign** (not "story") because `story` already means card Story links in `rooms.ts` / the engine; the UI says "Story Mode".

## Global Constraints

- Owner Toon works from a phone: UI strings in Thai, short; show card NAMES, never card ids, to players.
- **Never deploy.** Work on branch `feature/story-mode`; push the branch; send the Vercel preview link `https://varecrazy-card-battles-git-feature-story-mode-toonvrcz.vercel.app/play`; wait for the owner to say "Deploy". Migration is **076** (next free number). Production edge function and migration are NOT touched in this plan.
- Hard story rules (owner handoff): do not change item rewards; items are story keys only (no effect on card battles); free order for the 5 targets; ASUNA's secret is shown only after winning her duel; the character is named **Guide ten** (card id `1GOKU-015` keeps its id, but never show "1GOKU" to players); Follow You and Copter identities unchanged; Card Battle stays the core, no new battle rules.
- The 5 items: PK → "BALL VRCZ Tumbler"; Guide ten → "TOON VRCZ Shirt"; LALAPING → "NU VRCZ Ball" (a crystal orb, owner decision); BOBO → "ADD VRCZ Hat" (black and purple cap, gold V); ASUNA → "Relic Stand".
- Points: 10 per duel win (rematches allowed), at most 100 Point per Asia/Bangkok day from Story Mode in total; losing or abandoning pays nothing; the item/clear is given on the first win only.
- Any change under `src/engine` or `src/play-entry.ts` requires rebuilding `public/engine.js`: `npx esbuild src/play-entry.ts --bundle --format=iife --global-name=VCZE --minify --charset=utf8 --outfile=public/engine.js`.
- `tests/xss-allowlist-lint.test.ts` must keep passing: in `play.html` use `esc()` for every interpolated value and no computed-property assignment.
- Full `npm test` hangs in this sandbox: run targeted files (`npx vitest run tests/<file>`), several at a time, in the background with output to a file when slow. Known pre-existing failures: `tests/effect-text.test.ts` ("real seeded abilities produce no warning"), `tests/gamedata.test.ts` ("fusion needs spell + both in hand + ticked partner").
- Every table has RLS enabled (see `tests/rls-phase1.test.ts`); new tables must too.
- Commit trailers: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01UmYwZeAkuV8t2qAdPt48bn`.

## Review Focus

Inputs and conditions the spec implies but the happy-path tests would miss, most likely first. Each has a pinning test in the owning task.

1. **Player closes the app mid-duel or starts another duel.** The old room must not stay "playing" forever, and two live duels for one player must not exist. Expected: leaving/abandoning is a loss with no Point; starting a new duel ends the previous one as a loss. (Task 5, Task 6)
2. **Daily cap edges.** 95 Point already paid today → the next win pays 5; at 100 → pays 0 but still clears the duel and gives the item; a win just after Bangkok midnight pays again. Replays after the first win pay Point but never re-give the item. (Task 6)
3. **No profile / offline guest.** Story needs a profile (progress and Point). Expected: a clear Thai 401 message, not a crash, and the lobby button explains it. (Task 7, Task 10)
4. **Invalid or unowned deck, invalid evo deck.** Same checks as online rooms (40 cards, max 3 copies, ≥3 Lv.15, Signature cards must be owned); the error text names the problem. (Task 5)
5. **Bot never ends its turn / stuck pending.** The server bot loop must be bounded and must never leave the human waiting on the bot; a human response window (trap) must stop the loop. (Task 5)

---

### Task 1: Script types and validator

**Files:**
- Create: `src/engine/story-types.ts` (the pure type declarations below, so the browser bundle in Task 8 can share them), `src/server/campaign-script.ts` (validator, loader; re-exports the types)
- Test: `tests/campaign-script.test.ts`

**Interfaces:**
- Consumes: `CardDef` from `src/engine/game.ts`, `validateDeck` from `src/engine/deck-view.ts`, `BotLevel` from `src/engine/bot.ts`.
- Produces (types in `src/engine/story-types.ts`, functions in `campaign-script.ts`; both importable from `campaign-script.ts`; used by every later task):
  - `type Line = { who: string; text: string; portrait?: string; spoiler?: boolean }`
  - `type SceneNode = { kind: 'scene'; bg?: string; img?: string; lines: Line[]; spoiler?: boolean }` (`bg`/`img` are art keys, see Task 2)
  - `type Target = { id: string; label: string; card: string; before: SceneNode[]; duel: string; after: SceneNode[] }` (`card` = character id, shown as the card picture)
  - `type Node = SceneNode | { kind: 'hub'; prompt: string; targets: Target[] } | { kind: 'duel'; duel: string } | { kind: 'end'; text: string }`
  - `type DuelDef = { id: string; enemyName: string; enemyCard: string; deck: string[]; evo?: string[]; level: BotLevel; playerDeck?: string[]; pays: boolean; item?: string }` (`playerDeck` = fixed deck the player must use, for the opening duel; `item` = item id granted on first win)
  - `interface Script { id: string; title: string; cover: string; items: { id: string; name: string; art?: string }[]; duels: DuelDef[]; chapters: { id: string; title: string; nodes: Node[] }[] }`
  - `validateScript(s: unknown, pool: Map<string, CardDef>): string[]` (problems in English for developers; `[]` = valid)
  - `publicScript(s: Script): Omit<Script, 'duels'> & { duels: Omit<DuelDef, 'deck' | 'evo' | 'playerDeck'>[] }` (enemy decks stripped)
  - `getScript(id: string): Script | null`, `listScripts(): Script[]` (read from `SCRIPTS`, filled in Task 3)

- [ ] **Step 1: Write the failing tests** in `tests/campaign-script.test.ts`, using a small in-file fixture script and a pool built from `db/seed/toon-cards.json` + `spell-cards.json` + `trap-cards.json` (see how `tests/official-decks.test.ts` builds `byId`):
  - `accepts a minimal valid script` → `validateScript(fixture, pool)` equals `[]`.
  - `rejects a duel deck that fails the 40-card rules` (expects a problem containing the duel id).
  - `rejects a hub target whose duel id does not exist`, `rejects duplicate duel ids`, `rejects an item id that is not in items`.
  - `rejects spoiler content outside a target's "after"` (a `spoiler: true` scene or line inside `before`, or in a chapter's plain nodes, is a problem).
  - `requires every hub target to carry exactly one item` is NOT required (opening duel has none); instead `rejects two duels granting the same item`.
  - `publicScript removes every deck` (no `deck`, `evo`, `playerDeck` keys anywhere in `JSON.stringify(publicScript(fixture))`).
- [ ] **Step 2: Run to confirm it fails.** Run: `npx vitest run tests/campaign-script.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the types and the three functions in `src/server/campaign-script.ts`. `validateScript` reuses `validateDeck` for `deck` and `playerDeck`; collect all problems instead of stopping at the first. `SCRIPTS` starts as an empty record here.
- [ ] **Step 4: Run to confirm it passes.** Same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(story): script types and validator`.

---

### Task 2: Import the owner's art and write the manifest

**Files:**
- Create: `assets/story/follow-you/*.webp`, `docs/story/art-manifest.md`, `scripts/story-art-import.sh`
- Test: `tests/story-art.test.ts`

**Interfaces:**
- Produces: art keys used by the script in Task 3. Naming scheme: `op-NN` (opening, in story order), `hub-NN` (map, signpost, campfire, five-card choice, dock), `pk-NN`, `guideten-NN`, `lalaping-NN`, `bobo-NN`, `asuna-NN` (each in story order: meet, explain, duel table, duel, win, reward; ASUNA reveal images last), `ritual-NN` (3→2→1 order), `card-<CHARACTERID>` (portrait of each character card). URL of a key: `/assets/story/follow-you/<key>.webp`.
- `docs/story/art-manifest.md` is a table: key, source upload file name, what the image shows, notes (baked text, known mismatch).

- [ ] **Step 1: Write the failing test** `tests/story-art.test.ts`: every art key referenced by `db/story/follow-you.json` (once Task 3 exists; until then it only checks the manifest) has a matching `assets/story/follow-you/<key>.webp`, and every file is ≤ 250 KB. Test name: `every art key in the manifest exists on disk and is under 250 KB`.
- [ ] **Step 2: Run to confirm it fails** (`npx vitest run tests/story-art.test.ts` → FAIL, no manifest).
- [ ] **Step 3: Import.** The images are in `/mnt/user-data/uploads/` (this evening's story uploads, timestamps 19:02–19:07 and the earlier 14:50 batches carry the older cards; open each candidate with the Read tool to identify it, do not guess from the file name). `scripts/story-art-import.sh <src> <key>`: `convert <src> -resize 1280x -quality 80 assets/story/follow-you/<key>.webp`. Cover: 7 character cards, 20 opening images, 3 ritual, 3 PK, 5 Guide ten, 7 LALAPING, 10 BOBO, 6 ASUNA. Known notes to record in the manifest, not fix: BOBO image with the red cap (`BOBO_s_Glowing_Victory_Cap`) is NOT imported (owner: regenerate); the 1GOKU card portrait has "1GOKU" baked in its banner (record it; Task 9 overlays the real name "Guide ten" over the portrait banner); the three ritual images show a soccer ball instead of the orb (kept as temporary art, record it); VICTORY text is baked into the Guide ten and LALAPING victory images (fine); ASUNA images with stubble (reveal) get keys `asuna-reveal-NN` so the script can keep them in `after`.
- [ ] **Step 4: Run the test and check sizes.** Run: `npx vitest run tests/story-art.test.ts` — Expected: PASS. Also `du -sh assets/story` should be under ~10 MB.
- [ ] **Step 5: Commit** `feat(story): import Follow You art and manifest`.

---

### Task 3: The Follow You script and enemy decks

**Files:**
- Create: `db/story/follow-you.json`
- Modify: `src/server/campaign-script.ts` (fill `SCRIPTS` by importing the JSON)
- Test: `tests/campaign-follow-you.test.ts`

**Interfaces:**
- Consumes: Task 1 types and `validateScript`; Task 2 art keys.
- Produces: `SCRIPTS['follow-you']` with these ids, which later tasks and tests rely on: duel ids `opening-godwa`, `pk`, `guideten`, `lalaping`, `bobo`, `asuna`; item ids `tumbler`, `shirt`, `orb`, `cap`, `relic-stand`; chapter ids `c1-find-the-pup`, `c2-ritual`.

- [ ] **Step 1: Write the failing tests** in `tests/campaign-follow-you.test.ts` (pool built as in Task 1 plus the signature/other seeds needed by the decks):
  - `the real script validates` → `validateScript(getScript('follow-you')!, pool)` is `[]`.
  - `has the five items and the six duels from the owner's handoff` (exact ids above; the opening duel has `pays: false`, `level` any; the other five `pays: true` and each grants exactly its item).
  - `ASUNA's reveal is only in her "after" scenes` (every node/line with `spoiler: true` belongs to target `asuna`'s `after`).
  - `no player-visible text contains "1GOKU"` (scan all `text`, `who`, `label`, `title`, `name` in the script).
  - `every art key used by the script has a file` (the check Task 2 deferred).
- [ ] **Step 2: Run to confirm it fails.** `npx vitest run tests/campaign-follow-you.test.ts` — FAIL.
- [ ] **Step 3: Write `db/story/follow-you.json`.** Structure: chapter `c1-find-the-pup`: opening scenes (Alpha Mother hires GOD WA; Follow You and Copter; GOD WA arrives) → `duel` node `opening-godwa` (player uses fixed `playerDeck`: 3× `FOLLOW-YOU-015` plus 37 free cards chosen from `toon-cards.json` / `spell-cards.json` / `trap-cards.json` so it passes `validateDeck`; enemy `GOD-WA-015`) → scenes (poison, Copter sent away, Follow You becomes a pup, forest, campfire) → `hub` with five targets in this card order: PK (`PK-015`), Guide ten (`1GOKU-015`), LALAPING (`LALAPING-015`), BOBO (`BOBO-015`), ASUNA (`ASUNA-015`). Chapter `c2-ritual`: Relic Stand ritual scenes (`ritual-01..03`) then `end` "ติดตามตอนต่อไป". Dialogue is **placeholder Thai written from the owner's handoff outline** (owner rewrites later; keep lines short, characters in role: ASUNA flirty with Follow You only after the reveal). Each target: `before` = meet + explain duel, `after` = win scene + item reward scene; ASUNA's `after` starts with the reveal scenes marked `spoiler: true`. Enemy decks: 40 cards, 3 copies of the target's own Lv.15 character, 3 copies each of 3–4 other free Lv.15 characters, remaining slots from free spells/traps; free cards only (no Signature cards in this task). `level`: `easy` for PK, `normal` for the rest, `hard` for `opening-godwa`.
- [ ] **Step 4: Wire the import.** In `campaign-script.ts`: `import followYou from '../../db/story/follow-you.json'` and register it in `SCRIPTS`. Check esbuild bundles it: run the edge-bundle command from CLAUDE.md to `/tmp/edge.js` and confirm it contains `"opening-godwa"`.
- [ ] **Step 5: Run tests.** `npx vitest run tests/campaign-script.test.ts tests/campaign-follow-you.test.ts tests/story-art.test.ts` — Expected: PASS.
- [ ] **Step 6: Commit** `feat(story): Follow You script with placeholder dialogue and enemy decks`.

---

### Task 4: Migration 076 and progress service

**Files:**
- Create: `db/migrations/076_campaign_progress.up.sql`, `db/migrations/076_campaign_progress.down.sql`, `src/server/campaign-rules.ts` (`CAMPAIGN`, `dailyUsed`), `src/server/campaign.ts`
- Test: `tests/campaign-progress.test.ts`

**Interfaces:**
- Consumes: `Economy.resolve(key)` / `resolveRequired(key)` from `src/server/economy.ts`; `getScript` from Task 1.
- Produces in `campaign.ts`:
  - in `campaign-rules.ts`: `export const CAMPAIGN = { pointsPerWin: 10, dailyCap: 100 } as const` (imported by `campaign.ts` and, in Task 6, `campaign-settle.ts`)
  - `class Campaign { constructor(svc: CardService); list(key?: string): Promise<{ stories: { id: string; title: string; cover: string; items: { have: number; total: number } }[]; daily: { used: number; cap: number; perWin: number } }>; get(key: string | undefined, storyId: string): Promise<{ script: ReturnType<typeof publicScript>; cleared: string[]; items: string[]; daily: { used: number; cap: number; perWin: number } }> }`
  - in `campaign-rules.ts`: `export async function dailyUsed(tx: Db, playerId: string): Promise<number>` (sum of today's `economy_ledger` rows of kind `story`, Asia/Bangkok day)
- Table: `campaign_progress(player_id uuid → players ON DELETE CASCADE, story_id text, duel_id text, first_win_at timestamptz default now(), wins int not null default 1, primary key (player_id, story_id, duel_id))`, RLS enabled; down migration drops it.

- [ ] **Step 1: Write the failing tests** in `tests/campaign-progress.test.ts` (PGlite + `migrateUp`, a profile from `Economy.createProfile()`):
  - `migration 076 up and down are reversible` (table exists after up, gone after down).
  - `a new player has nothing cleared and 0 of 5 items` (`get(...).cleared` is `[]`, `items` is `[]`).
  - `items are derived from cleared duels` (insert rows for `pk` and `bobo` → `items` equals `['tumbler','cap']`; the opening duel grants none).
  - `daily used counts only today's Bangkok-day story ledger rows` (insert ledger rows: today 40, yesterday 100 via `created_at` → `daily.used` is 40).
  - `list/get without a profile key throw a 401 AppError`.
  - `unknown story id throws 404`.
- [ ] **Step 2: Run to confirm it fails.**
- [ ] **Step 3: Implement** the migration (match the style of `db/migrations/073_gfx_config.up.sql`) and `Campaign.list/get/dailyUsed`. Thai error messages in the style of `economy.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/campaign-progress.test.ts tests/rls-phase1.test.ts` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(story): migration 076 and progress service`.

---

### Task 5: Bot-driven duel rooms

**Files:**
- Create: `src/server/campaign-bot.ts`
- Modify: `src/server/rooms.ts` (new `createCampaign`, small hooks in `tick`, `act`, `shape`, `rematch`), `src/server/campaign.ts` (`startDuel`)
- Test: `tests/campaign-duel.test.ts`

**Interfaces:**
- Consumes: `botPick`, `BotLevel` (`src/engine/bot.ts`), `act`, `Game` (`src/engine/game.ts`), `mover`, `turnLen`, `RoomMeta` (`src/engine/turn-timer.ts`), `Rooms.loadPool`/`checkDecks`/`buildGame` (private, used from inside `Rooms`), `DuelDef` (Task 1).
- Produces:
  - `src/server/campaign-bot.ts`: `export interface CampaignMeta { story: string; duel: string; pays: boolean; item: string | null; level: BotLevel }`; `export const BOT_SEAT = 1`; `export function advanceBot(g: Game, meta: RoomMeta & { campaign?: CampaignMeta }, now: number): Game` — refreshes `meta.seen[1] = now`, then while `winner === null && mover(g) === 1` applies `act(g, botPick(g, level))` at most 400 times; if the cap is hit it applies `{ t: 'next' }` / `{ t: 'pass' }` forcing progress and, if still stuck, forfeits the bot seat; afterwards sets `meta.deadline = now + turnLen(meta)` when it is the human's move (null when the game is over).
  - `Rooms.createCampaign(o: { pid: string; deck: string[] | null; evo: string[] | null; duel: DuelDef; storyId: string }): Promise<{ code: string; token: string; seat: 0 }>` — creates a `play_rooms` row directly in status `playing` (`is_public` false, tokens `[humanToken, null]` so no bot token exists, profiles `[pid, null]`, decks `[{m: playerDeck, e: evo}, {m: duel.deck, e: duel.evo ?? null}]`), builds the game with the existing `buildGame`, writes `meta.campaign`, applies the `hard` extra opening card to the bot (the client does the same for bot games: first card of the bot deck moved to hand), runs `advanceBot` once (the bot may move first), first player random.
  - `Campaign.startDuel(key: string | undefined, storyId: string, duelId: string, deck?: unknown, evo?: unknown): Promise<{ code: string; token: string; seat: 0 }>` — resolves the profile (401 if none), finds the duel in the script (404), uses `duel.playerDeck` if set else validates `deck`/`evo` with `Rooms.checkDecks` rules, and ends any other `playing` campaign room of this player as a loss (via `Rooms.leave`-equivalent forfeit) before creating the new one.
  - Hooks in `Rooms`: in `tick` and `act`, after the game state is final for the request and when `meta.campaign` exists, call `advanceBot` before saving (also refresh `meta.seen[1]` BEFORE `tickRoom` so the human's poll does not forfeit the "absent" bot); `rematch` throws 409 for campaign rooms; `shape` adds `campaign: { story, duel, item }` (and, when finished, the result fields added in Task 6) only when `meta.campaign` exists — responses for normal rooms must be byte-identical to today.

- [ ] **Step 1: Write the failing tests** in `tests/campaign-duel.test.ts` (world helper as in `tests/reward-farming.test.ts`; a tiny test script injected into `SCRIPTS` or the real `follow-you` script):
  - `startDuel returns a playing room where the human is seat 0` (view shows `status: 'playing'`, `seat: 0`, and the opponent hand is redacted like a normal room).
  - `the bot plays its whole turn inside the human's act` : the human ends the turn with `{ t: 'next' }` repeatedly; afterwards `view` shows the game back on the human's seat (`game.active === 0`, turn advanced by 2) and the bot's moves in the log.
  - `the bot moves first when it wins the coin toss` : force the first player to seat 1 (seed/`first` via a test hook or loop `startDuel` until it happens, bounded to 20 tries) and assert the human gets a view with `active === 0` already.
  - `a human response window stops the bot loop` (construct a state with `pending.responder === 0` through a normal game; assert `advanceBot` returns without acting).
  - `advanceBot always terminates` : with a stub `botPick`-like game that never ends its turn (use a `Game` whose bot has no legal progress), assert it returns within the cap and the game is over or the human is the mover.
  - `starting a second duel ends the first as a loss` (first room becomes `finished`, winner seat 1).
  - `an invalid deck is rejected with the validator's Thai message` and `an unowned Signature card is rejected` (same rules as `Rooms.create`).
  - `opening duel uses the fixed player deck and ignores a client deck`.
  - `normal PvP room views are unchanged` (no `campaign` key in `Rooms.view` of a normal room).
  - `the bot seat never appears as a joinable seat` (`join`, `spectate`, `listPublic` cannot reach the room).
- [ ] **Step 2: Run to confirm it fails.** `npx vitest run tests/campaign-duel.test.ts` — FAIL.
- [ ] **Step 3: Implement** `campaign-bot.ts`, `Rooms.createCampaign` and the hooks, then `Campaign.startDuel`. Keep `rooms.ts` edits small and commented; if `shape`'s return type needs widening, do it locally.
- [ ] **Step 4: Run** `npx vitest run tests/campaign-duel.test.ts tests/rooms.test.ts tests/online-timers.test.ts tests/room-lobby.test.ts tests/quick-match.test.ts` — Expected: all PASS (existing room tests prove nothing regressed).
- [ ] **Step 5: Commit** `feat(story): server-driven bot duels on play_rooms`.

---

### Task 6: Duel settlement (Point, daily cap, first clear)

**Files:**
- Create: `src/server/campaign-settle.ts`
- Modify: `src/server/rooms.ts` (`settle`: campaign branch; `shape`: result fields)
- Test: `tests/campaign-settle.test.ts`

**Interfaces:**
- Consumes: `CampaignMeta` (Task 5), `CAMPAIGN` and `dailyUsed` from `campaign-rules.ts` and the table from Task 4.
- Produces: `export async function settleCampaign(tx: Db, profiles: (string | null)[], g: Game, meta: RoomMeta & { campaign: CampaignMeta }): Promise<void>` — runs once per room (guarded by `meta.rewarded`), inside the room transaction. If the human (seat 0) won: lock the player row (`SELECT … FROM players WHERE id=$1 FOR UPDATE`), upsert `campaign_progress` (insert, or `wins = wins + 1`), compute `paid = pays ? min(pointsPerWin, dailyCap - dailyUsed) : 0` (never below 0), add `paid` to `players.points`, insert one `economy_ledger` row (`kind 'story'`, `ref '<story>:<duel>'`) only when `paid > 0`, and record in `meta.campaignResult = { won: true, paid, firstClear: boolean, item: string | null }` (item only on first clear). A loss records `{ won: false, paid: 0, firstClear: false, item: null }` and writes nothing else. In `Rooms.settle`, a room with `meta.campaign` calls this and returns (never the PvP `award`/`record`); `shape` exposes `campaignResult` as `campaign.result` for finished rooms.

- [ ] **Step 1: Write the failing tests** in `tests/campaign-settle.test.ts` (drive finished rooms by calling `settleCampaign` through real rooms: win by making the bot forfeit via the human's actions is impractical, so set `play_rooms.state.winner` through a test helper that finishes the room the way `reward-farming.test.ts` does with `leave`, plus direct `settleCampaign` calls on a crafted game for the win cases):
  - `first win pays 10, clears the duel and grants the item once`.
  - `a rematch win pays 10 again but gives no item and keeps wins counting` (`wins` = 2).
  - `a loss pays nothing and writes no progress`.
  - `abandoning (leave) is a loss`.
  - `the opening duel (pays false) clears but pays 0 and writes no ledger row`.
  - `cap: with 95 paid today the next win pays 5; with 100 it pays 0 yet still clears and grants the item`.
  - `cap resets on the next Bangkok day` (move today's ledger rows to yesterday's `created_at`, next win pays 10).
  - `settling twice pays once` (`meta.rewarded`).
  - `two simultaneous wins cannot exceed the cap` (two `settleCampaign` calls in two transactions at 90 used: total paid ≤ 10).
  - `the ledger page shows Story Mode payouts` : `Economy.ledger()` returns the story rows; add the Thai label for kind `story` ("Story Mode") where the client names ledger kinds (find the existing mapping for `draw`/`login` in `public/play.html`).
- [ ] **Step 2: Run to confirm it fails.**
- [ ] **Step 3: Implement** `settleCampaign` and the `Rooms.settle`/`shape` changes. Use `Economy`-style SQL (see `award`); no new points column.
- [ ] **Step 4: Run** `npx vitest run tests/campaign-settle.test.ts tests/campaign-duel.test.ts tests/reward-farming.test.ts tests/pvp-history.test.ts tests/missions.test.ts` — Expected: PASS (PvP rewards, history and missions untouched).
- [ ] **Step 5: Commit** `feat(story): duel settlement with daily cap and first-clear items`.

---

### Task 7: API routes

**Files:**
- Modify: `src/server/api.ts` (three routes, placed with the other public `/api/play/*` routes)
- Test: `tests/campaign-api.test.ts`

**Interfaces:**
- Consumes: `Campaign.list/get/startDuel` (Tasks 4, 5).
- Produces (JSON over HTTP, player identified by header `x-player-key` like the other play routes):
  - `GET /api/play/story` → `Campaign.list` result.
  - `GET /api/play/story/<id>` → `Campaign.get` result.
  - `POST /api/play/story/<id>/duel` body `{ duel: string, deck?: string[], evo?: string[] }` → `201 { code, token, seat: 0 }`. The room is then used through the existing `/api/play/rooms/<code>` view/act/leave routes with `Authorization: Bearer <token>`.

- [ ] **Step 1: Write the failing tests** in `tests/campaign-api.test.ts` using `dispatch` (see how `tests/rooms.test.ts` or `tests/shop.test.ts` call it):
  - `GET /api/play/story without a key is 401 with a Thai message`.
  - `list → get → start duel → view → act round trip works over dispatch` (status codes 200, 200, 201, 200, 200).
  - `unknown story is 404, unknown duel is 404, bad JSON body is 400`.
  - `the public script response never contains enemy decks` (search the response text for a card id that only appears in an enemy deck).
- [ ] **Step 2: Run to confirm it fails.**
- [ ] **Step 3: Implement** the routes (regex `^/api/play/story(?:/([a-z0-9-]+)(?:/(duel))?)?$`; no new vercel rewrite, `/api/*` already proxies).
- [ ] **Step 4: Run** `npx vitest run tests/campaign-api.test.ts tests/campaign-duel.test.ts` — PASS.
- [ ] **Step 5: Commit** `feat(story): story API routes`.

---

### Task 8: Story flow engine (pure)

**Files:**
- Create: `src/engine/story-flow.ts`
- Modify: `src/play-entry.ts` (export as `VCZE.storyFlow`), `public/engine.js` (rebuild)
- Test: `tests/story-flow.test.ts`

**Interfaces:**
- Consumes: the script types from `src/engine/story-types.ts` (Task 1; `src/engine` must not import from `src/server`).
- Produces in `story-flow.ts`:
  - `type Cursor = { c: number; n: number; t?: string; phase?: 'before' | 'duel' | 'after'; i: number }` (chapter, node, hub target id, phase inside a target, scene index)
  - `type Step = { kind: 'scene'; scene: SceneNode; line?: never } | { kind: 'hub'; hub: HubNode; state: { id: string; label: string; card: string; cleared: boolean }[] } | { kind: 'duel'; duel: string; target?: string } | { kind: 'end'; text: string }`
  - `startCursor(script): Cursor`, `stepAt(script, cursor, cleared: ReadonlySet<string>): Step`, `advance(script, cursor, cleared): Cursor` — moves past the current step; **a `duel` step whose duel is not in `cleared` never advances** (returns the same cursor); a hub with all targets cleared advances to the next node; after a target's `after` scenes the cursor returns to the hub.
  - `chooseTarget(cursor, targetId): Cursor`, `itemsOf(script, cleared): string[]`.

- [ ] **Step 1: Write the failing tests** in `tests/story-flow.test.ts` (the real `follow-you` script):
  - `starts at the first scene of chapter 1`.
  - `walking the opening reaches the opening duel and cannot skip it` (`advance` on the duel step with an empty cleared set returns an equal cursor).
  - `after clearing the opening duel the story continues to the hub`.
  - `the hub offers 5 targets in free order` (choosing any target first works; `chooseTarget` for an id not in the hub throws).
  - `a target walks before → duel → after → back to the hub`, with its `after` scenes shown only once the duel is cleared.
  - `the hub with 5/5 cleared advances to chapter 2` and `with 4/5 it stays`.
  - `itemsOf maps cleared duels to items` (`['tumbler','shirt',...]`, opening duel grants none).
- [ ] **Step 2: Run to confirm it fails.**
- [ ] **Step 3: Implement** the module and export it from `play-entry.ts`; rebuild the browser bundle with the command in Global Constraints.
- [ ] **Step 4: Run** `npx vitest run tests/story-flow.test.ts tests/campaign-script.test.ts` — PASS; confirm `git diff --stat public/engine.js` shows only the rebuilt bundle.
- [ ] **Step 5: Commit** `feat(story): pure story flow module and rebuilt engine bundle`.

---

### Task 9: Client story screens, duel start and end

**Files:**
- Modify: `public/play.html`
- Test: `scripts/story-e2e.cjs` (local browser check, modelled on `scripts/lobby-phase3-e2e.cjs`; run against `scripts/playtest-server.ts`, in-memory DB, never production)

**Interfaces:**
- Consumes: `/api/play/story*` (Task 7), `VCZE.storyFlow` (Task 8), existing helpers in `play.html`: `API`, `esc`, `toast`, `closeM`, `ME`, `activeDeck`, `myIds`, `myEvoIds`, `startPoll`, `saveRoom`, `clearRoom`, `lobby`, `deckList`, the game-over block in `render()` (search `class="box govr`).
- Produces (new functions in `play.html`, plain JS in the file's existing style):
  - `storyHome(msg?)` — story select: one card per story (Follow You: cover, item count `n/5`, today's Point `used/100`).
  - `storyOpen(id)` — loads `/story/<id>`, restores the cursor from `localStorage['vcz_story_'+id]` (cosmetic only, the server's `cleared` decides what is playable), calls `storyStep()`.
  - `storyStep()` — renders the current `Step`: `scene` = full-screen background art + character portrait + text box, tap/click or Space/Enter for the next line, "ข้าม" to skip the scene, back button; `hub` = the 5 target cards (card art via `card-<id>` key, name from the script, ✓ and item name when cleared, "สู้ซ้ำ (ได้ Point)" when cleared) plus the items strip; `duel` = confirm panel "เตรียมสู้กับ <ชื่อศัตรู>" showing the active deck name (or "ใช้เด็คสำเร็จของเกม" for the fixed opening deck) with buttons "เริ่มสู้", "จัดเด็ค", "กลับ"; `end` = text and "กลับหน้าหลัก".
  - `storyDuel(duelId)` — `POST /story/<id>/duel` with `{ duel, deck: myIds(), evo: myEvoIds() }`; on success set `ON = { code, token, seat: 0, campaign: { story: id, duel: duelId } }`, call `saveRoom()`, store `localStorage.vcz_story_ctx = id`, `closeM()`, `startPoll()` — exactly like `quickMatch` does for PvP.
  - Game-over override: when `ON && ON.campaign` the end box shows the outcome, "+N Point" or "Point วันนี้เต็มแล้ว (100/100)", the item name on first clear (name from the script, never the id), and buttons "ไปต่อ" (win → `storyOpen`), "ลองใหม่" (loss → `storyDuel` same duel), "จัดเด็ค", "กลับหน้าหลัก"; there is no rematch box (`rmRender` must not show for campaign). `pollNow` copies `r.campaign` into `ON.campaignInfo`.
  - Missing art: every `<img>` for story art uses an `onerror` handler that swaps in a plain gradient placeholder with the scene's speaker name, so a missing file never breaks a scene.
  - "Guide ten" portrait: the 1GOKU card art has the old name baked in its banner; render the name label over the banner area with a real-text plate (as `pgText`/`nvPlate` do) whenever the `card-1GOKU-015` art is shown.

- [ ] **Step 1: Write `scripts/story-e2e.cjs`** (fails first because no story button exists): start `scripts/playtest-server.ts` with an in-memory DB seeded like the other e2e scripts, create a profile, open `/play`, then assert: (a) the story select lists "Follow You"; (b) tapping through the opening scenes reaches the duel panel; (c) the opening duel starts and the battle UI appears (`body.ingame`); (d) after the human resigns the end box says defeat and offers "ลองใหม่" and no rematch button; (e) a screenshot of one scene in portrait (390×844) and one in landscape (844×390) is saved to `/tmp/story-*.png` and viewed with the Read tool.
- [ ] **Step 2: Run to confirm it fails.** `PORT=8801 node scripts/story-e2e.cjs` — FAIL.
- [ ] **Step 3: Implement** the screens and the end-box override in `play.html`. Keep markup helpers escaped (`esc`) and add a CSS block `.stv-*` near the other page styles; the text box must be readable on top of busy art (opaque plate, contrast ≥ WCAG AA) and tap targets ≥ 44px.
- [ ] **Step 4: Run** `PORT=8801 node scripts/story-e2e.cjs` and `npx vitest run tests/xss-allowlist-lint.test.ts` — PASS; look at the screenshots and fix layout problems.
- [ ] **Step 5: Commit** `feat(story): story screens, duel start and end screens`.

---

### Task 10: Lobby entry points (portrait, landscape, nav)

**Files:**
- Modify: `public/play.html` (functions `lobby`, `pvLobby`, `lobbyConcept`, the `SHORT`/`NAV` helpers and the landscape page-frame code that draws the lobby buttons)
- Test: extend `scripts/story-e2e.cjs`

**Interfaces:**
- Consumes: `storyHome` (Task 9).
- Produces: a "📖 Story Mode" button in all three lobby layouts (default `lobby()`, portrait `pvLobby()`, landscape `lobbyConcept()`), next to "เล่นกับบอท", using the same styling pattern as its neighbours. With no profile (`!ME.ok`) the button opens a short message "Story Mode ต้องมีโปรไฟล์ผู้เล่น (เชื่อมต่อไม่ได้ในตอนนี้)" instead of calling the API.

- [ ] **Step 1: Extend the e2e check** (fails first): in portrait and landscape the lobby shows the Story button without scrolling to it (bounding box inside the viewport), tapping it opens the story select; with the API unreachable (route blocked in the test) the no-profile message appears.
- [ ] **Step 2: Run to confirm it fails.** `PORT=8801 node scripts/story-e2e.cjs` — FAIL.
- [ ] **Step 3: Implement** the three buttons. Look at how `lbmain`, `data-sc` shortcuts and the landscape nav (`nvBar`, `NVL`) are built before choosing placement; landscape page frames use fixed canvas coordinates (`PGT`), so prefer adding the button inside an existing panel over changing the background art.
- [ ] **Step 4: Run** `PORT=8801 node scripts/story-e2e.cjs` and the existing lobby checks `node scripts/lobby-phase3-e2e.cjs` — PASS; view the screenshots in both orientations.
- [ ] **Step 5: Commit** `feat(story): lobby entry points`.

---

### Task 11: Enemy balance check and owner decision table

**Files:**
- Create: `scripts/story-enemy-sim.ts`, `docs/story/enemy-decks.md`
- Modify: `db/story/follow-you.json` (deck/level tweaks only)
- Test: `tests/campaign-follow-you.test.ts` (existing; rerun)

**Interfaces:**
- Consumes: `botPick`, `createGame`, `act`, the enemy decks from the script, reference player decks: the two official decks from migration `072_official_decks` ("ละลายเกาะ", "หลุมพลาง") and the opening duel's fixed Follow You deck.
- Produces: a table in `docs/story/enemy-decks.md` — per duel: enemy name, level, deck summary (card NAMES with counts), win rate of each reference deck over 100 games per pairing (seats alternate), average turns. Targets I will tune toward: PK 65–80% player win, Guide ten / LALAPING / BOBO 50–65%, ASUNA 45–60% (50 ATK / 1 DEF glass cannon), opening GOD WA with the fixed deck 55–70%. These are my proposal, the owner decides.

- [ ] **Step 1: Write the sim script** (modelled on `scripts/meta-sim.ts`; runs against the seed JSON, no DB) and run it: `npx tsx scripts/story-enemy-sim.ts` — Expected: prints one row per duel with the numbers above.
- [ ] **Step 2: Tune** decks/levels in `follow-you.json` until each row is inside its target band (change card mix or `level`, never card stats).
- [ ] **Step 3: Write `docs/story/enemy-decks.md`** from the final output (card names, not ids) and rerun `npx vitest run tests/campaign-follow-you.test.ts tests/campaign-script.test.ts` — PASS.
- [ ] **Step 4: Commit** `feat(story): enemy deck tuning and owner review table`.

---

### Task 12: Wrap-up, docs and preview

**Files:**
- Modify: `CLAUDE.md` (status block for Story Mode on this branch: not deployed, migration 076 written not applied, next migration 077; also record the `/tmp`-style deploy order for this feature: apply 076 → edge deploy (server code changed, bundle includes the JSON) → merge → push → verify), `docs/PROJECT-STATUS.md` if it lists features
- Test: all new test files plus the regression set

- [ ] **Step 1: Run the regression set** in the background and read the output file: `npx vitest run tests/campaign-script.test.ts tests/campaign-follow-you.test.ts tests/story-art.test.ts tests/campaign-progress.test.ts tests/campaign-duel.test.ts tests/campaign-settle.test.ts tests/campaign-api.test.ts tests/story-flow.test.ts tests/rooms.test.ts tests/online-timers.test.ts tests/reward-farming.test.ts tests/pvp-history.test.ts tests/rls-phase1.test.ts tests/xss-allowlist-lint.test.ts tests/vercel-routes.test.ts > /tmp/story-tests.txt 2>&1` — Expected: all PASS (only the two known pre-existing failures may appear if those files are added to the run).
- [ ] **Step 2: Verify the edge bundle builds** with the command from CLAUDE.md to `/tmp/edge.js` and confirm it contains the script (`grep -c opening-godwa /tmp/edge.js`) and no import of `fs`.
- [ ] **Step 3: Update `CLAUDE.md`** (backlog: remove "Story Mode" from open items, add the status block; keep it short).
- [ ] **Step 4: Push the branch** `git push -u origin feature/story-mode`, wait for the Vercel preview (check with the Vercel MCP `list_deployments`), open the preview URL's `/play` path with `web_fetch_vercel_url` to confirm it loads, then send the owner one short Thai message with the preview link. Tell him plainly: the preview uses the production API, which does not have migration 076 or the story routes until he says "Deploy", so the Story button will show an error on the preview; the screens were checked locally with screenshots (attach 2).
- [ ] **Step 5: Commit** `docs(story): status and deploy notes`. **Do not merge to `main`. Do not deploy.**
