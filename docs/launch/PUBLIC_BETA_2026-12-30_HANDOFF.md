# Public Beta Launch Handoff — 2026-12-30

**Prepared:** 2026-12-16  
**Repository:** `ToonVrcz/VAreCrazy-Card-Battles-`  
**Target:** Public Beta on 2026-12-30  
**Audience:** General public  
**Expected launch-day audience:** ~100 players; plan for up to 100 concurrent users  
**Owner:** Toon

## 1. What success means

The target is not “all features complete.” The target is a stable, understandable Public Beta where a new player can discover the game, start a battle, complete it, understand the result, and choose a next action.

The game should retain its combined identity:
- Collectible characters/cards.
- Strategic deck-building and battles.
- Evolution and Fusion.
- Story, characters, and the VAreCrazy universe.
- Social play and competition.

The first-play path must be simple even though the complete game has strategic depth.

## 2. Current verified project context (as of the audit branch)

Use the following documents as source context, and re-check the current branch/live state before acting:

- `CLAUDE.md` — operational rules, architecture, live endpoints, project constraints, and current handoff notes.
- `docs/system-audit/FULL_GAME_AUDIT.md` — Phase 0/1 source and read-only production findings plus the later round-2 checks.
- `docs/system-audit/TEST_BASELINE.md` — test baseline and checks that were/weren't run.
- `docs/system-audit/HANDOFF_ERRATA.md` — corrections to the earlier full-game handoff.
- `docs/PLAYTEST.md`, `docs/PLAYTEST-CHECKLIST.md` — existing playtest features and an older playtest plan; verify for freshness.
- `docs/ux-ui/LOBBY_V2_AUDIT_2026-11-30.md` — earlier Lobby UX audit and limitations.
- `docs/ux-ui/CMS_CARD_EXTENSIBILITY_AUDIT_AND_PLAN.md` — card CMS and runtime compatibility design context.
- Branch `feat/ux-zero-confusion` — inspect exact diff/status; do not assume merged/deployed.

### 2.1 Important system/security status

The audit branch's `CLAUDE.md` records:
- Migration 084 (`084_rls_public_tables`) was applied to Production on 2026-12-15 with owner approval.
- RLS enabled and API grants revoked for `shared_decks`, `card_balance`, `gfx_config`, `avatars`, and `site_images`.
- Read-only post-apply checks confirmed the five tables have RLS enabled and no anon/authenticated table grants; the `rls_disabled_in_public` advisor finding disappeared.
- Features API returned Story on and Tournament off; avatars and shared decks returned expected records.
- `/api/play/gfx-config` returned empty override values because the DB row was the default empty row and the static fallback was also empty. Audit G-01 classifies this as default behavior, not a Migration 084 regression; built-in default colours apply.
- Next new migration is 085. Do not apply or create another migration for this finding.

This is a summary of recorded evidence, not permission to write to Production. Re-check current state before any release action.

### 2.2 Test and gameplay audit status

The current audit docs record:
- Full Vitest baseline: 107 files, 963 tests passed, 1 skipped, 0 failed (at the recorded run).
- Browser engine and admin-tools bundles matched fresh builds.
- Card runtime audit: all 180 seed cards mapped to runtime; character effects parsed and support entries validated. This proves mapping/validation, **not** that every card's displayed text matches behavior in every scenario.
- Evolution/Fusion exploit tests: 16 cases passed; a low-severity defense-in-depth gap remains for level validation of Fusion hand pieces, and the default Fusion bottom-card percentage differs from Production configuration when config loading fails. Both require owner review before rule/config changes.
- Tournament unit/integration suite: 14 files / 157 tests passed; browser UI E2E and real multi-device testing were not run in the recorded audit.
- Local PGlite simulation: 100 players / 50 rooms, 60 seconds, 0 app errors; it is **not** proof of real Supabase/Vercel capacity.
- Real staging infrastructure load test for 100 concurrent users remains outstanding.
- Per-card text-vs-behavior scenario coverage remains outstanding.
- Tournament feature flag was OFF in the recorded Production read; keep it gated until browser E2E and explicit owner approval.

The audit reports are dated. Claude must re-run or verify current results before using them as launch certification.

## 3. Owner's product decisions

- Product identity should combine collecting, strategy, Evolution/Fusion, Story/characters, and community.
- The owner does not yet know which feature players enjoy most.
- There is no confirmed player feedback or funnel data supplied at handoff time.
- Target is public access, not invite-only.
- Expected launch-day users: approximately 100; owner also wants a plan for 100 concurrent users.
- Public Beta target date: 2026-12-30.

## 4. Biggest player risks to investigate

These are hypotheses, not confirmed churn causes:
1. New players may not know where to start.
2. Deck-building and terminology may be too demanding before the first battle.
3. Players may not understand card effects, turn state, unavailable actions, or battle outcomes.
4. The game's unique value may not be communicated clearly.
5. Players may finish one battle without a clear next goal.
6. Matchmaking may feel empty if the population is spread across too many modes/rooms.
7. Mobile, connection, or performance problems may interrupt play.

Collect evidence from actual first-time users. Do not present assumptions as facts.

## 5. Immediate work order

### Step A — Establish the current truth
- Inspect current branch, main, `feat/ux-zero-confusion`, and deployed state.
- Identify which UX changes are already implemented, tested, merged, or live.
- Reconcile docs against source; flag stale notes.
- Do not duplicate completed work.

### Step B — Run beginner usability tests
- Use `docs/ux/BEGINNER_PLAYTEST_PLAN.md`.
- Target 5–8 first-time participants if available.
- Do not coach during the task.
- Record raw counts, timings, observed blockers, and participant quotes anonymously.
- If participants are unavailable, report “not run”; do not fabricate results.

### Step C — Identify the smallest P0 fixes
- Fix only blockers that prevent discovery, starting, or completing a first battle.
- Prefer copy, guidance, default deck, and error feedback over large redesigns.
- Do not change HP/ATK or core rules.
- Propose gameplay or balance changes separately for owner approval.

### Step D — Analytics and measurement
- Inspect existing telemetry before adding new events.
- Propose minimal funnel events and privacy handling in `docs/ux/PLAYER_ANALYTICS_PLAN.md`.
- Do not add a paid service or Production migration without approval.
- Analytics failure must never block battle or settlement.

### Step E — Technical release verification
- Finish outstanding runtime behavior scenarios, Evolution/Fusion review, Tournament browser E2E if the feature is intended to launch, and real-device checks.
- Run staging load tests at 100 concurrent users. Local PGlite simulation is not sufficient.
- If capacity cannot be proven, propose a lower launch cap with evidence and owner approval.
- Keep Tournament OFF unless its full browser flow is verified and the owner approves enabling it.

## 6. Launch acceptance gates

| Gate | Evidence required |
|---|---|
| First-time player can start | Fresh-player observation, no facilitator intervention |
| Starter deck is legal | Source/test evidence and a real first battle |
| Battle is understandable | Player can explain turn objective and available action |
| Battle can complete | E2E and real test match |
| Result is clear | Player can explain outcome and next step |
| Security/data integrity | No unresolved confirmed P0; P1 reviewed and disposition recorded |
| PvP/rewards | Correct, idempotent settlement; disconnect/timeout paths tested |
| Mobile | Real-device smoke tests or documented launch limitation |
| Infrastructure | Staging load test and agreed concurrency cap |
| Operations | Monitoring, bug reporting, backup, rollback, owner on-call plan |

## 7. Scope discipline

Do not attempt to ship every system for launch. A feature may be hidden or gated if it is not ready.

Recommended:
- Core battle and a ready-to-play path first.
- Story and collection as supporting experiences only if current flags and flows are verified.
- Tournament remains off until browser E2E passes and the owner approves.
- Defer large achievements, Battle Pass, new currencies, large mission systems, and major redesigns.

## 8. Non-negotiable constraints

- Never change HP or ATK values.
- Never change core gameplay rules without owner approval.
- No Production writes, data changes, or migrations without explicit owner approval.
- Never deploy until the owner says **“Deploy”**.
- Pushing to `main` triggers Vercel deployment; do not merge/push to main as part of this task.
- Work on isolated branches and use reviewable PRs.
- No paid service or added recurring cost without asking.
- Never expose admin credentials, tokens, recovery codes, or secrets.
- Do not force-kill processes the owner is running.
- Keep source-of-truth documentation updated after approved work.

## 9. Definition of done for this handoff

Claude has:
- Reconciled the existing branches and UX work.
- Run or explicitly marked beginner testing as not run.
- Produced evidence-backed top blockers and feature appeal findings.
- Proposed the smallest safe P0/P1 fixes and estimates.
- Identified what is not ready for 2026-12-30.
- Verified test, mobile, Tournament, and infrastructure gaps.
- Waited for owner approval before major implementation.

**The goal is to make players enjoy the first battle and want another one — not to make every feature ship before launch.**
