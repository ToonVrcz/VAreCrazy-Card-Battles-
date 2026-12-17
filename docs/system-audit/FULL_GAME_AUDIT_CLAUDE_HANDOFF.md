# VAreCrazy Card Battles — Full Game Audit & Claude Handoff

> **Document status:** Initial source-grounded audit / investigation brief  
> **Prepared:** 2026-12-15  
> **Repository:** `ToonVrcz/VAreCrazy-Card-Battles-`  
> **Audited ref:** `main` at `4c24bb0b3e7f4218ad5a24a93f4c615226169c5f`  
> **Purpose:** Give Claude a consolidated map of the game, verified observations, risks, and a safe, prioritized plan for a deeper audit and fixes.
>
> **Important:** This is not a declaration that the game is bug-free, not a complete line-by-line audit of all 1,009 files, and not approval to change gameplay or production. All observations must be re-verified against the current branch and live schema before implementation.

---

## 0. Non-negotiable owner constraints

1. **Do not change any card's HP or ATK values.** This includes seeds, migrations, generated data, CMS defaults, fixtures, and Production.
2. Do not change game rules, damage formulas, LP, summon limits, Evolution/Fusion rules, card IDs, or player/card/deck data without explicit owner approval.
3. Do not deploy, merge to `main`, or modify the live Production database as part of this audit.
4. Do not run destructive migrations or data repair against Production.
5. Preserve backward compatibility for existing players, inventories, decks, matches, campaign progress, and CMS records.
6. Do not mark an Effect Registry option Supported unless the server validator, parser, and runtime all implement it and tests prove parity.
7. Do not infer that seed files fully represent Production. Production-only relations and rules have been documented.
8. Separate verified facts, hypotheses, recommendations, and unknowns. Cite exact file paths, functions, line ranges, tests, and migration IDs in the final report.
9. Work on an isolated branch. Keep changes narrow and reviewable. Report every changed file.
10. If a proposed fix requires a new gameplay capability or a rule decision, stop and submit a proposal instead of implementing it.

## 1. Executive summary

The repository contains a substantial card-game platform rather than only a battle prototype. The source tree includes a TypeScript game engine, browser UI, server services, Supabase/PostgreSQL migrations, Admin CMS, economy, collection/deck systems, Story/Campaign, PvP rooms, and Tournament features.

The initial repository inspection found:

- 1,009 entries in the recursive Git tree at the audited ref.
- 106 test files matching `tests/**/*.test.ts`.
- Migration numbering through `083_tournament_friendly.up.sql` (migration numbers are not all consecutive).
- Latest inspected main commit: `4c24bb0b3e7f4218ad5a24a93f4c615226169c5f`, dated 2026-12-15.
- Recent commits on 2026-12-15 include Tournament UI/admin/player work, friendly tournaments, spectator/live match list, bracket display, prep windows, and Tournament end-to-end test/documentation.
- A Tournament feature flag exists and can be switched by an authorized admin; the code supports the feature flag being off independently of the feature being deployed.
- The repository has historical audit documents and exports which must not be treated as live Production truth without refresh.

This report is a **high-level, source-grounded handoff**. Claude must perform the deeper module-by-module verification described below before declaring any subsystem READY.

## 2. Repository map and architecture

### 2.1 Main technology areas

| Area | Evidence / location | Notes |
|---|---|---|
| Browser application | `src/`, `public/` | Inspect actual entry points and generated bundles before changing UI. |
| Game engine | `src/engine/` | Shared deterministic rules and action resolution. |
| Server/API | `src/server/` | Profile, rooms, economy, Story, Tournament, admin services. |
| Database | `db/migrations/`, `db/seed/` | PostgreSQL schema, seed data, evolving rules. |
| Card exports | `card-data-export/` | Historical export/snapshot; not automatically current. |
| Tests | `tests/` | 106 test files discovered by filename scan; actual pass count not run in this audit. |
| Static assets | `assets/`, `public/` | Need inventory and reference-integrity check. |
| Project instructions | `CLAUDE.md`, `HANDOFF-CHATGPT.md` | Reconcile with current source and owner constraints. |

### 2.2 Architectural model (conceptual)

```text
Player / Admin Browser UI
        |
        v
     API Layer
        |
        v
 Server Services --------------------> Supabase / PostgreSQL
   |       |       |
   |       |       +--> Economy / Inventory / Rewards
   |       +----------> Story / Campaign / Tournament
   +------------------> Rooms / PvP
        |
        v
 Shared Game Engine
 (rules, actions, effects, combat, evolution, fusion)
```

The engine appears intentionally separated from presentation and is used by server-side game flows. Claude must verify every call path to ensure the server remains authoritative and that clients cannot submit trusted state or settle rewards directly.

### 2.3 CI/build status

The recursive tree scan did not identify files under `.github/workflows/`. This is only a directory scan observation, not proof that no external CI exists. Inspect repository settings, package scripts, deployment configuration, and any external CI before concluding CI is absent. Add a minimal reproducible CI workflow only after checking the current build/test commands and owner approval.

## 3. Card data: reconcile the different counts

Several different datasets exist and must not be conflated.

### 3.1 Current repository seed files inspected

The following counts were read from the current `main` seed JSON files:

| Seed file | Rows |
|---|---:|
| `db/seed/toon-cards.json` | 52 |
| `db/seed/spell-cards.json` | 10 |
| `db/seed/trap-cards.json` | 10 |
| `db/seed/support-cards.json` | 2 |
| `db/seed/draw-cards.json` | 40 |
| **Total rows across these files** | **114** |

The 40 rows in `draw-cards.json` are additional spell/trap draw-pool records, not 40 additional characters. Across these files the observed type totals are:

- Character: 52
- Spell: 30
- Trap: 30
- Evolution: 1
- Fusion: 1

Character levels in `toon-cards.json` at this ref:

- Lv15: 42
- Lv40: 7
- Lv70: 3
- Lv99: 0

There are 42 distinct character chain keys in the inspected character seed.

### 3.2 Historical card export / Production snapshot

The export file `card-data-export/cards.json` contains 70 card rows and `card-data-export/card-effects.json` contains 78 effect rows. The Production snapshot in `card-data-export/production-snapshot/` was created from read-only Production SELECTs on **2026-11-19** and reports 70 Production cards.

These figures do not contradict the 114 seed rows: the files represent different collections/purposes, and draw-pool entries and other seed records are not necessarily included in the historical export in the same way.

The Production snapshot also records Production-only relations/data not represented by repo seed files, including:
- 39 evolution chains
- 7 card fusion partner rows
- 8 card story links
- 21 card affiliations
- 27 affiliation synergies
- 100 media assets
- 3 card frames
- 26 game_rules rows
- 57 taxonomy values
- 0 fusion_recipes rows
- 0 stories and 0 story_members rows at that snapshot

The snapshot lists taxonomy element keys `alchemy` and `wind` as absent from repo taxonomy seed at that time. Re-check current schema/data; do not assume this remains true.

**Required action:** produce a current, read-only Production inventory report (if authorized connector access exists) and compare it with current seed, migrations, and export. Never overwrite Production or regenerate seeds from stale snapshots.

## 4. Gameplay systems — source observations and audit requirements

### 4.1 Battle engine and turn flow

Inspected source includes `src/engine/game.ts`, `src/engine/config.ts`, and related effect/registry modules.

Observed engine structure includes:
- Game state with two players, field, hand, deck, graveyard, active player, phase, pending response, and winner.
- Main and battle phases.
- Action validation before resolving player actions.
- Actions including summon, evolve, fuse, set, attack, respond, cast, pass, and next.
- A pending-response mechanism that pauses an action and resumes after the opponent responds.
- Turn-start processing including poison, traps, effects, and draw.
- Turn-end processing including traps, effects, temporary ATK/DEF cleanup, and active-player switch.
- Game state is cloned during action resolution; review performance and correctness but do not refactor without evidence.

**Audit tasks:**
1. Map every legal action to its preconditions, state mutations, events, and error paths.
2. Verify action ownership, active player, phase, slot bounds, card ownership, and pending-response rules.
3. Verify all client-supplied indices/objects are validated before use.
4. Verify no client can mutate engine state, choose an opponent's response, or bypass server validation.
5. Add property/fuzz tests for malformed actions, duplicate indices, negative/out-of-range values, stale states, and pending actions.
6. Verify turn timer expiry, disconnect, reconnect, surrender, and simultaneous action behavior at the room/service layer.

### 4.2 Combat, LP, DEF, elements

Do not copy formulas from old docs without checking current source. The old `CARD_BALANCE_REVIEW_V2.md` describes a formula resembling `floor(max(1, ATK - DEF) * element multiplier)` for unit combat and states that direct attacks bypass DEF/elements. That document is explicitly **PROPOSED / NOT APPROVED** and dates from an earlier review.

The current engine config is read from rules/element data when a game is created and stored as a game snapshot (`g.cfg`), so a rules edit should not silently change an already-running game. Confirm exact formula, bounds, rounding, damage attribution, LP cap, and direct-attack behavior directly from current source and tests.

**Audit tasks:**
- Document exact unit-vs-unit formula and order of DEF / element / floor / minimum damage.
- Document direct attack formula and any maximum damage cap.
- Document counterattack behavior and whether attacker/defender both take damage.
- Document LP starting value and win conditions.
- Verify all 12 taxonomy element keys and the actual element advantage matrix in the current database.
- Verify missing/rare elements do not create dead matchup rules.
- Add exhaustive pairwise tests for element matchups and boundary values.
- Do not change HP/ATK, LP, formulas, or multipliers without owner approval.

### 4.3 Summon, Evolution, Fusion

Current inspected source validates:
- Normal summon is limited to Lv15 characters and one normal summon per turn.
- Evolution requires a valid next form in the same chain, an Evolution card, and the configured number of sacrifices.
- Evolution and Fusion share a special-summon-per-turn restriction in the inspected path.
- Fusion accepts pieces from hand or field under restrictions; field pieces must be Lv15 and not already fused.
- Fusion checks pair eligibility/bonus using configured pairs and an any-pair fallback when enabled.
- Fused units cannot evolve in the inspected evolution path.
- Higher-level forms can return to the owner's Evolution/extra deck when destroyed, subject to compatibility behavior for legacy games.

**Critical verification items:**
- Confirm the actual configured sacrifice table and whether it is indexed by target or source level.
- Confirm whether the number of face-up Evolution cards is a current rule or an obsolete design proposal. Do not implement a rule from GDD alone.
- Verify all paths for cards taken from hand/field, duplicate indices, same-card selection, slot collisions, failed/cancelled effects, and response windows.
- Verify HP carry-over on Evolution, status carry-over, buffs, temporary modifiers, and passive aura recalculation.
- Verify Fusion stat calculation, pair bonus selection, fused-card graveyard/extra-deck routing, and effects of each fused piece.
- Verify rollback behavior if a response cancels or interrupts an action.
- Build tests for all legal/illegal combinations and legacy saved game states.

### 4.4 Spell / Trap / Support cards

Seed data includes spell/trap/support records. Historical audit `docs/system-audit/EFFECT_COMPATIBILITY_MATRIX.md` notes that some spell/trap behavior is hard-coded by card ID and that effect rows may be descriptive rather than executable. Re-verify this against current `game.ts`, support registry, CMS and database schema.

**Audit tasks:**
- For every spell/trap ID, map card text -> CMS fields -> validator -> runtime operation -> tests.
- Identify any card where visible text does not match actual runtime.
- Identify any Admin field that appears editable but does not affect runtime.
- Confirm trap set timing, activation windows, response order, once-per-game/turn behavior, and graveyard movement.
- Verify support-op registry parity with runtime and reject unsupported combinations.
- Add automated consistency validation and make warnings explicit; do not silently rewrite card text.

### 4.5 Effects / Combo / Effect Registry

Inspected files include:
- `src/engine/effects.ts`
- `src/engine/effect-registry.ts`
- `src/engine/game.ts`
- `src/server/service.ts`
- `tests/effect-registry.test.ts`

The historical compatibility matrix states:
- Registry parity was tested in one direction (Registry-supported configurations parse), not necessarily the reverse direction.
- Legacy/free-text editing can potentially create effect rows that are not executable.
- A publish gate exists for character effects, while some non-character types are exempt because their behavior is implemented differently.
- `combo` trigger was listed as unsupported by the engine in that audit.
- `once_per_game` was described as per unit instance rather than once per player per entire match.
- Spell/trap effect rows may not control runtime if behavior is card-ID-based.

These are **historical findings, not assumed current truth**. Re-run all tests and re-audit current source.

**Required work:**
1. Create a complete registry -> validator -> parser -> runtime compatibility matrix.
2. Test every Supported field combination and meaningful cross-field combination.
3. Test legacy data round-trip and publish transitions.
4. Block or visibly warn on non-executable legacy effects before publish.
5. Make unsupported fields disabled with a clear reason.
6. Document exact use-limit semantics.
7. Confirm whether Combo is still unsupported; if so, keep it clearly marked unsupported and propose engine work separately.
8. Do not expand effect capability as part of a card-balance-only task.

### 4.6 Deck, collection, shop and economy

Inspected source includes `src/server/economy.ts`; seed files include draw cards. Profile creation code has global and per-IP rate-limit checks and writes starter points to an economy ledger in a transaction. The code also has beta access behavior that can expose all published cards up to the configured max copies while beta access is enabled.

**Audit tasks:**
- Trace profile creation, authentication/key handling, guest access, beta access, inventory, collection, deck validation, shop purchase, draw, pity, mission claim, and reward settlement.
- Verify every wallet mutation is transactional and has a unique idempotency key or ledger constraint.
- Verify no reward can be claimed twice under retries/races.
- Test multi-account farming, self-match farming, draw/claim concurrency, profile creation flood, and stale keys.
- Verify deck size, copy limits, Evolution deck rules, banned cards, and tournament overrides match UI and server validation.
- Check if starter rewards, PvP rewards, mission rewards, shop prices, and tournament prizes are consistent across all entry points.
- Preserve player data and existing inventory. No production modifications.

### 4.7 PvP rooms and match settlement

Historical owner context identifies prior reward-farming concerns; this report does not claim they are all still present or fixed. Current economy code includes profile creation rate limits. Inspect current room and settlement implementations, including transaction boundaries.

**Audit tasks:**
- Verify room creation/join codes, matchmaking, public rooms, disconnect/reconnect, turn timer, surrender, timeout, rematch, and match history.
- Verify server computes winner and all rewards from authoritative state.
- Ensure both players are not paid winner rewards regardless of result.
- Ensure only one settlement can occur per match, including simultaneous retries.
- Prevent two-account/self-play farming where applicable, with rate limits and abuse telemetry.
- Test duplicate settlement, disconnect at final action, simultaneous result submission, and replayed requests.
- Verify bot matches and friendly rooms have the intended reward eligibility.

### 4.8 Story / Campaign

Inspected repository paths include story-related server modules, migrations 076–081, enemy deck/library support, campaign progress, duel logs, and reward settlement.

**Audit tasks:**
- Trace Story feature flag, story catalog, chapter/quest availability, progress persistence, fixed enemy decks, battle launch, win/loss, reward settlement, and replay.
- Verify progress cannot be advanced by client-submitted results.
- Verify repeatable rewards cannot be farmed.
- Verify Story assets and IDs resolve.
- Check Story Mode data compatibility with existing card IDs and deck rules.
- Verify story UI and battle engine use the same rule snapshot.
- Treat all narrative/dialogue changes as separate from engine changes.

### 4.9 Tournament

Inspected current source includes:
- `src/server/tournament-types.ts`
- `src/server/tournament-admin.ts`
- `src/server/tournament-prizes.ts`
- Tournament flow/player/room modules
- Migrations `082_tournaments.up.sql` and `083_tournament_friendly.up.sql`
- Feature flag support in `src/server/features.ts`

Recent main commits on 2026-12-15 describe Tournament admin, player pages, HTTP routes, prep screen, deck limits, time warnings, friendly rooms, season hall of fame, official-only trophies/prizes, bracket table, plan/time estimate, spectator live-match list, and an E2E test/documentation pass.

Tournament types support statuses:
- draft, registration, checkin, running, finished, cancelled
- entry states including registered, checked_in, active, eliminated, removed, dq, winner
- match states prep, playing, done
- result reasons played, walkover, dq, admin, bye

Prize code inspected uses a transaction, locks the tournament row, skips unfinished/friendly tournaments, inserts a unique tournament/player prize row, and only credits wallet when the insert succeeds. Verify the corresponding unique constraints and all caller transaction boundaries.

**Audit tasks:**
- Run the documented Tournament E2E suite in an environment with required DB/API variables.
- Verify bracket sizes, byes, pairing randomness, round advancement, walkovers, DQ, admin overrides, and champion determination.
- Verify check-in/prep deadlines and lazy tick behavior under concurrent requests.
- Verify deck snapshots cannot be modified after lock except during permitted prep windows.
- Verify best-of-3 score progression and game number transitions.
- Verify friendly tournaments never pay official prizes/trophies.
- Verify only eligible users/admins can create, join, start, cancel, override, and spectate.
- Verify prize settlement is idempotent and transactionally safe.
- Confirm actual feature flag value in the environment before stating that Tournament is enabled or disabled. Code support alone does not prove the live flag value.
- Do not enable the flag or create live tournaments without owner approval.

### 4.10 Admin CMS and generated assets

CMS has a structured Effect Registry and publishing workflow. The repository also contains generated browser bundles/assets.

**Audit tasks:**
- Trace source module -> build command -> generated output for each admin bundle.
- Check whether generated files are stale relative to source.
- Test desktop/mobile/responsive layouts and create/edit/delete/publish flows.
- Verify role/permission enforcement is server-side, not UI-only.
- Verify audit logs for sensitive admin actions.
- Verify safe handling of imported JSON, card text, image paths, HTML and user-generated content.
- Check XSS, unsafe HTML insertion, path traversal, file upload validation, and stale bundle risks.
- Do not hand-edit generated bundles unless project instructions explicitly require it; regenerate from source.

## 5. Historical audit documents and known discrepancies

The following documents were located and must be re-read and reconciled with current source before being treated as current:

- `docs/system-audit/CARD_BALANCE_REVIEW_V2.md`
- `docs/system-audit/EFFECT_COMPATIBILITY_MATRIX.md`
- `docs/system-audit/CARD_DATA_AUDIT.md` (verify current path/content)
- `docs/system-audit/ENGINE_RULE_AUDIT.md` (verify current path/content)
- `card-data-export/EXPORT_REPORT.md`
- `card-data-export/production-snapshot/production-only-data.json`
- `CLAUDE.md`
- `HANDOFF-CHATGPT.md`

Historical balance review V2 explicitly labels itself **PROPOSED / NOT APPROVED**, states there was no playtest data at the time, and says HP/ATK remain unchanged. Its tier estimates are heuristic estimates, not win rates. Do not convert those proposals into card edits without owner approval.

## 6. GitHub issues that are relevant

### Issue #1 — CMS Effects Audit, Compatibility & Pre-Deploy Verification
URL: https://github.com/ToonVrcz/VAreCrazy-Card-Battles-/issues/1

The issue's non-negotiable constraints include no HP/ATK changes, no Production deployment/data changes, isolated branch/PR, compatibility, and full test/build reporting. Re-check whether the issue's branch names and status still reflect current work.

### Issue #2 — Complete Balance Review & Revision Proposal for All 70 Cards
URL: https://github.com/ToonVrcz/VAreCrazy-Card-Battles-/issues/2

The issue requires a complete per-card review and structured proposal, explicitly not implementation, with HP/ATK unchanged. It asks for 70/70 card review based on the historical export. Reconcile the 70-card scope with current 114 seed rows and current Production data before expanding or narrowing scope. Do not assume the 70-card export is the full current catalog.

## 7. Priority findings / risk register

Severity below is a suggested investigation priority, not a confirmed vulnerability rating unless evidence is attached.

| ID | Priority | Topic | Current confidence | Required verification |
|---|---|---|---|---|
| A-01 | P1 candidate | Production vs seed/export drift | High that datasets differ; current live state unknown | Read-only schema/data inventory and diff |
| A-02 | P1 candidate | PvP reward farming / settlement idempotency | Historical risk; current fix status unknown | Trace current room settlement and run adversarial tests |
| A-03 | P1 candidate | Admin/CMS authorization and XSS | Needs current-source review | Permission matrix, payload tests, security tests |
| A-04 | P1 candidate | Generated bundle/source drift | Unknown | Rebuild and compare artifacts |
| A-05 | P1 candidate | Migration compatibility / recovery | 83 sequence observed; runtime status unknown | Fresh DB + upgrade DB + rollback/reapply in disposable DB |
| A-06 | P2 | Effect Registry/runtime parity | Historical documented gap; current status unknown | Full generated compatibility tests |
| A-07 | P2 | Card text vs actual runtime mismatch | Historical documented concern | Per-card execution audit |
| A-08 | P2 | Evolution/Fusion edge cases | Core paths present; exhaustive behavior unknown | Scenario/property tests |
| A-09 | P2 | Story reward/progress replay | Unknown | Idempotency and authoritative-result tests |
| A-10 | P2 | Tournament concurrency and settlement | Code exists; recent E2E commit exists | Run E2E and concurrency tests |
| A-11 | P2 | No CI workflow files found in scanned tree | Observation only | Verify external CI/settings |
| A-12 | P3 | Documentation drift | High likelihood; docs are historical | Update docs with source refs and audit date |

## 8. Required Claude execution plan

Work in this order. Do not start broad refactors.

### Phase 0 — Establish truth
- [ ] Read `CLAUDE.md` and `HANDOFF-CHATGPT.md`.
- [ ] Confirm current main SHA and working branch.
- [ ] Read package scripts and build/test instructions.
- [ ] Inventory all source, generated files, migrations, seeds, tests and deployment config.
- [ ] Establish read-only Production access status. If unavailable, explicitly mark Production comparisons BLOCKED.
- [ ] Reconcile card counts and dataset provenance.
- [ ] Produce a current module map.

### Phase 1 — Reproducible baseline
- [ ] Install using the lockfile and documented package manager.
- [ ] Run typecheck/build/lint/test commands that actually exist.
- [ ] Run full test suite and record exact command, pass/fail/skip counts and logs.
- [ ] Run CMS E2E and Tournament E2E where environment permits.
- [ ] Record baseline failures without modifying unrelated code.
- [ ] Check generated bundles against build output.

### Phase 2 — Security and data integrity
- [ ] Review authentication/profile key handling.
- [ ] Review all admin permission checks.
- [ ] Review XSS/HTML/asset path/import validation.
- [ ] Review room actions and authoritative settlement.
- [ ] Review economy ledger, idempotency and race conditions.
- [ ] Review migrations in disposable databases.
- [ ] Add regression tests for confirmed issues.

### Phase 3 — Gameplay correctness
- [ ] Document all battle actions and state transitions.
- [ ] Confirm exact combat/LP/element formulas.
- [ ] Validate all card effects and support operations against runtime.
- [ ] Audit all active card IDs, text, effect behavior, and deck legality.
- [ ] Test Evolution/Fusion and graveyard/extra-deck transitions.
- [ ] Test Story and Tournament flows.
- [ ] Do not rebalance or change HP/ATK.

### Phase 4 — Balance analysis (proposal only)
- [ ] Establish actual in-game dataset as the source of truth.
- [ ] Review every active card individually.
- [ ] Separate published/draft/in-review/retired and draw-pool records.
- [ ] Analyze roles, redundancy, counterplay, card advantage, removal, healing, protection, loops, evolution and fusion.
- [ ] Use actual match/deck telemetry if available; otherwise clearly label all estimates theoretical.
- [ ] Prepare proposed DEF/effect changes only, with HP/ATK identical to current values.
- [ ] No card data edits until the owner approves the proposal.

### Phase 5 — Fixes and handoff
- [ ] Fix only confirmed P0/P1 issues with isolated commits.
- [ ] Add regression tests for every fix.
- [ ] Keep each PR scoped by module.
- [ ] Provide changed-file list, before/after behavior, test evidence, migration notes, rollback plan, and residual risks.
- [ ] Do not merge/deploy or touch Production.

## 9. Required deliverables from Claude

Create/update the following documents on a dedicated audit branch:

1. `docs/system-audit/FULL_GAME_AUDIT.md` — final source-grounded module-by-module report.
2. `docs/system-audit/PRODUCTION_SEED_RECONCILIATION.md` — read-only comparison of Production vs seeds/exports/migrations (or clearly blocked if unavailable).
3. `docs/system-audit/SECURITY_AND_ECONOMY_AUDIT.md` — auth, admin, rooms, rewards, economy, idempotency.
4. `docs/system-audit/GAMEPLAY_RULES_REFERENCE.md` — exact current battle, combat, effect, Evolution, Fusion, spell/trap rules with source links.
5. `docs/system-audit/CARD_RUNTIME_COMPATIBILITY.csv` or `.md` — every active card ID mapped to text/effect/runtime/test.
6. `docs/system-audit/TEST_BASELINE.md` — actual commands and results.
7. `docs/card-balance/CARD_BALANCE_REVIEW.md` — per-card review for the reconciled active catalog.
8. `docs/card-balance/CARD_REVISION_PROPOSAL.json` — every card explicitly included, unchanged cards included, HP/ATK preserved.
9. `docs/card-balance/CARD_CHANGELOG.md` — rationale for every proposed adjustment.
10. `docs/card-balance/TEST_PLAN.md` — scenarios and regression coverage.

Every report must include audit date, audited commit SHA, scope, limitations, evidence paths/line references, severity, and whether the finding is confirmed or only suspected.

## 10. Definition of done

The audit is complete only when:
- [ ] Every core module has been inspected and its entry points documented.
- [ ] Production/seed/export differences are reconciled or explicitly blocked by lack of access.
- [ ] Actual test/build results are recorded; no fabricated pass counts.
- [ ] All confirmed P0/P1 issues have a safe fix or an explicit owner decision.
- [ ] Card/effect text and runtime compatibility is mapped for the current active catalog.
- [ ] All 70 historical export rows are accounted for, and additional current seed/Production rows are reconciled.
- [ ] HP and ATK values are unchanged.
- [ ] No Production data was modified and no deployment/merge was performed.
- [ ] All proposed gameplay/balance changes remain proposals until owner approval.
- [ ] Claude provides a concise executive summary and a clear READY / NOT READY recommendation per subsystem.

---

## 11. Short instruction to Claude

You are receiving this document as an audit handoff, not as permission to change game rules. Start with Phase 0 and Phase 1. Verify every claim against the current branch; historical snapshots and previous assistant summaries are not authoritative. Prioritize security, Production/data integrity, server-authoritative gameplay, and reproducible tests. Do not change HP/ATK, do not deploy, do not merge to main, and do not modify Production. Deliver evidence-based findings and proposals before implementing gameplay or balance changes.
