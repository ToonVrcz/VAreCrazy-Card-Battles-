# FULL GAME AUDIT — Phase 0 + Phase 1 (2026-12-15)

Scope: verify `FULL_GAME_AUDIT_CLAUDE_HANDOFF.md` (PR #54) against current source and a **read-only** look at production (SELECT / advisor only; nothing written, nothing deployed, no merge to main).
Ref: `main` 4c24bb0 (+ docs/story/splash merges). Status per finding: CONFIRMED (evidence), REFUTED, or UNVERIFIED.

## Executive summary
- Automated baseline is green: 961 tests pass, bundles match source.
- **One real P1 (security config):** 5 production tables have RLS off and `anon`/`authenticated` hold full grants (see S-01).
- The handoff has factual errors about seed counts and Tournament/migration status (H-01..H-04). Several "historical risks" are already fixed.
- No gameplay/balance/HP/ATK change was made or proposed here.

## Findings
| ID | Sev | Status | Finding | Evidence | Proposed fix (not applied) |
|---|---|---|---|---|---|
| S-01 | **P1** | CONFIRMED (config); exploitability UNVERIFIED; FIXED: migration 084 applied to production 2026-12-15, verified | `public.shared_decks`, `card_balance`, `gfx_config`, `avatars`, `site_images` have **RLS disabled**; `anon` and `authenticated` have SELECT/INSERT/UPDATE/DELETE/TRUNCATE on them. If PostgREST exposes `public` (default), anyone with the public anon key could rewrite/truncate them (e.g. `gfx_config` colours, shared decks, avatars, site images). All other tables have RLS on with no policy (= deny). | Supabase security advisor `rls_disabled_in_public` (5 tables); `information_schema.role_table_grants`. Created by migrations 034/035/054/057/073 without `ENABLE ROW LEVEL SECURITY`. | New migration: `ALTER TABLE … ENABLE ROW LEVEL SECURITY` on the 5 tables (+ optionally `REVOKE ALL … FROM anon, authenticated`). The app uses the service/server connection so it should be unaffected; test on a disposable DB first. Needs owner OK to apply. |
| S-02 | P3 | CONFIRMED | Pair-limit anti-farming is **fail-open**: if the history query errors, the limit is skipped and only logged. | `src/server/rooms.ts` `eligible()` catch block | Acceptable by design (game must finish); add alert/metric. |
| A-02 | — | REFUTED as open risk | PvP settlement is idempotent: `meta.rewarded` guard under `SELECT … FOR UPDATE` on the room row; surrender/timeout seat unpaid; same/guest profile unpaid; pair cap 3/day with `pg_advisory_xact_lock`; Story & Tournament games bypass PvP rewards. | `rooms.ts` `settle`, `eligible`; tests "a finished PvP match pays both profiles once…", "a surrendering player is never paid…" pass | none. Remaining unknown: real two-player production match behaviour (14 `pvp_matches` rows exist). |
| A-03 | — | Partly verified | Admin routes call server-side `need(u, perm)` (`src/server/api.ts:15`); 18 `/api/admin/*` routes checked by grep, all use `need`. XSS lint (124 tests) passes. Full permission matrix not exhaustively enumerated. | `api.ts` | Add a generated test that every `/api/admin/*` route rejects a no-permission user. |
| A-04 | — | REFUTED | `public/engine.js` and `public/admin-tools.js` are byte-identical to a fresh build. Edge bundle not compared (needs deployed body). | `cmp` | none |
| A-05 | P3 | PARTLY | Production migration list ends at `083_tournament_friendly`; it matches the repo (001–083; 020 intentionally skipped; 015 applied under the name `014_level_frames`; 078/079 recorded as `story_enemy_decks`/`story_deck_library`). Correction: the current CLAUDE.md top status says "next new migration = 084" — that is right; this pass used 084 for S-01 (branch only, not applied). | `list_migrations` | none |
| A-06 | P2 | CONFIRMED (unchanged) | Effect trigger `combo` is still registered as **unsupported** ("เอนจินยังไม่มี Combo"); `once_per_game` is per **unit instance** (`u.used[k]`), not per player per match. | `effect-registry.ts:28`; `game.ts:317,330` | Keep marked unsupported; propose engine work separately. Document semantics. |
| A-11 | P2 | CONFIRMED | No `.github/` directory and no CI; `package.json` has only `test`/`dev`; no typecheck/lint. Full suite takes ~13 min. | repo tree | Add CI only with owner approval (note: Vercel CI exists but isn't configured here). |
| A-12 | P3 | CONFIRMED | Docs drift: `docs/system-audit/ENGINE_RULE_AUDIT.md` says hand max 5 and "draw with full hand does nothing"; code/production `hand_max` = 10 and overflow goes to graveyard (CLAUDE.md). `HANDOFF-CHATGPT.md` still says PvP = 200 points, evolution etc. (dated 2026-11-11). | `RULES.handMax:10` in `game.ts:20`; prod `game_rules.hand_max=10` | Mark old docs "historical" or refresh. |
| H-01 | P3 | CONFIRMED error in handoff | Handoff says seeds total **114** rows. Actual `db/seed/*-cards.json`: 52 characters + 69 spells + 54 traps + 2 support = **177** (it omitted `signature-cards.json` 39 and `element-cards.json` 24). Production: 52 char, 71 spell, 60 trap, 1 evo, 1 fusion = **185**, all `published`. Difference (8) is explained by migrations (e.g. counter-traps 074) not in seed JSON. | seed count script; prod SELECT | Don't use 114/70 as the catalog size. |
| H-02 | P3 | CONFIRMED error | Handoff says Tournament flag "can be switched" and lists 083 as unverified; prod `feature_flags`: `tournament=false`, `story=true`. Migrations 082/083 are applied in production. | prod SELECT, `list_migrations` | none |
| H-03 | P3 | CONFIRMED | Handoff's "Lv15 42 / Lv40 7 / Lv70 3" refers to older numbers; production has 52 published characters (all levels). | prod SELECT | none |
| H-04 | info | CONFIRMED | `game_rules` has 32 rows in prod; includes `fusion_any_pair.enabled=false`, `hand_max=10`, `element_matrix` includes `alchemy`/`wind` (the 2026-11-19 snapshot's "absent" note is stale). | prod SELECT | refresh the snapshot docs |
| D-01 | P2 | UNVERIFIED | Seed JSON vs production drift for Fusion partners/Story/Synergy/draw tiers exists (CLAUDE.md says client seed mirrors prod since 2026-12-08). Not diffed card by card in this pass. | — | Phase 3 per-card runtime map |

## Not done yet (honest limits)
Phase 2 deep dives (every admin route's permission, upload/path validation, economy ledger race tests), Phase 3 per-card runtime compatibility CSV, Evolution/Fusion property tests, Tournament browser e2e, migration down/up replay, balance review (Phase 4). No fix was implemented; no production data changed.

## Recommendation per subsystem
Engine/combat: READY (tests green, no new defect found). PvP settlement: READY pending a real two-player production match. Economy: READY (no race found in code read; ledger deep-test pending). Story: READY (switch ON). Tournament: NOT YET enabled (flag OFF) — run its browser e2e before turning on. Database exposure: **NOT READY until S-01 is fixed.**

---
# Pre-launch round 2 (2026-12-15 night) — read-only production, no writes

| ID | Sev | Status | Finding | Evidence | Fix |
|---|---|---|---|---|---|
| G-01 | none | CLOSED, not a defect | `/api/play/gfx-config` returning `{"version":1,"elements":{},"environments":{}}` is the **default row inserted by migration 073** (`updated_at` 2026-12-10 10:12, `updated_by` null, 0 audit entries). Nobody ever saved overrides; the static fallback `public/gfx/gfx-config.json` is also empty. Empty = built-in default colours. Not caused by migration 084 (server connects as owner, RLS does not apply). | prod SELECT `gfx_config`; `src/server/gfx-config.ts`; `public/gfx/gfx-config.json` | none |
| C-01 | none | CONFIRMED OK | Card runtime: all 180 seed cards map to runtime. 60/60 character effects pass `parseEffect` (prod also has exactly 60 character effect rows); every spell/trap with `support` passes `validateSupport` (prod: 61 spells + 50 traps with support); the other 20 (SPL-001..010, TRP-001..010) are hard-coded by ID in `game.ts`. `tests/support-registry.test.ts` checks registry ⇄ engine parity both ways. Full list: `CARD_RUNTIME_COMPATIBILITY.csv`, script `scripts/audit-card-runtime.ts`. Limit: this checks *executability*, not that each card's text equals its behaviour (needs per-card scenario tests). | script output: 0 non-executable | — |
| E-01 | none | CONFIRMED OK | Evolution/Fusion exploit attempts all rejected with state unchanged: negative/fractional/NaN/huge/string/`__proto__` indices, sacrificing the evolving unit/empty/out-of-range/duplicate slots, skipping levels, wrong chain, evolving Lv99, non-Evolution card, 2nd special summon per turn, evolving on the opponent's turn/battle phase/after game over, same card twice or the Fusion card as a piece, non-pair fusion (any-pair off). Damage kept, HP ≥ 1, used card + sacrifices to graveyard. New `tests/audit-evo-fusion-exploits.test.ts`: 16 pass. | test file | — |
| E-02 | P3 | CONFIRMED (defense in depth) | Fusion **hand** pieces are not level-checked (field pieces must be Lv15). A non-Lv15 character in hand with a configured pair would fuse. Not reachable in normal play (main deck cannot contain Lv40+; hand cards come from the main deck). | test "KNOWN GAP" | add `level === 15` check for hand pieces (rule-neutral hardening; needs your OK) |
| E-03 | P3 | CONFIRMED | Engine default fusion `bottom` = 50% (`config.ts:26`) while production `fusion_stack_stats.bottom_card_percent` = 30. Online rooms and bot games get production values via the config snapshot (`cfg: BOTCFG`); the 50% default only applies if the config fails to load. | `config.ts:26`; prod `game_rules` | align the default to 30 (needs your OK: it is a rule value) |
| T-01 | none | CONFIRMED OK | Tournament: 14 test files / 157 tests pass (6/8/10-player brackets, byes, walkover, DQ, admin override, friendly flow, no PvP rows/rewards, prizes paid once, double `payPrizes` and double final-settle pay once, no prize for unfinished/friendly/DQ'd). `payPrizes` locks the tournament row and uses `PRIMARY KEY (tournament_id, player_id)` + `ON CONFLICT DO NOTHING RETURNING` so concurrent calls cannot double-pay. Not run: browser UI e2e (`scripts/*-e2e.cjs`, needs Playwright), real multi-device play, load test. Flag is OFF in production. | `tournament-prizes.test.ts` etc. | run browser e2e on a preview before turning the flag on |

## Not verified (honest limits)
Load test for 100 concurrent players (not done; edge CPU limits and 1.5 s polling are the likely bottleneck — needs a real test), per-card text-vs-behaviour scenarios, real phones.

## Load simulation (2026-12-15, local, `scripts/load-sim.ts`)
50 rooms / 100 players, each seat polls `Rooms.view` every 1.5 s, bots act on their turn, 60 s, in-memory PGlite (no Supabase, no network).
Result: 3985 polls (66/s) + 2274 acts, **0 errors**; poll p50 1 ms / p95 3 ms / p99 5 ms; act p50 4 ms / p95 7 ms / p99 9 ms; avg poll payload ~7 KB.
**Limits (do not read this as a capacity proof):** PGlite is one in-process connection with no network latency, so it does not model Supabase Postgres connection limits, edge cold starts/CPU limits, or Vercel rewrite latency. It only shows the app layer has no O(n) blow-up or lock error at this size. Real infrastructure load test (against a staging Supabase project) is still required before the 30 Dec beta. Note: avg poll payload ~7 KB x 66 polls/s ~ 0.5 MB/s egress at 100 players.

## P3 fixes proposed on branch `fix/audit-p3-fusion` (NOT merged/deployed; waits for owner "Deploy")
- E-02: Fusion pieces taken from the hand must be Lv.15 (checked after the Signature/special-summon checks so existing error order is unchanged).
- E-03: engine default `fusionStack.bottom` 50 -> 30 to equal the production rule `fusion_stack_stats.bottom_card_percent=30` (production games already use 30 via config; only code paths without config, e.g. local tests/tutorial, change). HP/ATK of cards untouched.
- Needs `public/engine.js` rebuild (done) and an edge bundle rebuild at deploy time.
