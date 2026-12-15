# Errata for `FULL_GAME_AUDIT_CLAUDE_HANDOFF.md` (PR #54) — verified 2026-12-15

Checked against `main` and a read-only look at production. Use these corrections instead of the handoff's figures.

| Handoff says | Verified |
|---|---|
| Seed files total **114** rows (52 char + 10 spell + 10 trap + 2 support + 40 draw) | The seed has more files. `db/seed/*cards*.json` = **180** rows (52 character, 72 spell, 55 trap, 1 evolution, 1 fusion; counted by `scripts/audit-card-runtime.ts`, plus 1 row in `counter-trap.json`). The handoff omitted `signature-cards.json` (39), `signature-cards-b.json` (3) and `element-cards.json` (24). |
| Production has 70 cards (snapshot 2026-11-19) | Production now has **185** cards, all `published`: 52 character, 71 spell, 60 trap, 1 evolution, 1 fusion. The 8 not in seed JSON come from migrations (e.g. counter-traps, 074). The 70-card export is historical only. |
| Character levels Lv15 42 / Lv40 7 / Lv70 3 / Lv99 0 | Seed has 52 characters across levels; do not size the catalog from the 70-row export. |
| Tournament "feature flag exists and can be switched" (current value unknown) | `feature_flags.tournament = false` (OFF); `story = true`. Migrations 082/083 are applied in production. |
| Migration sequence "83 observed, runtime status unknown" | Production migration list matches the repo through 083 (020 skipped on purpose; 015 recorded as `014_level_frames`). |
| No CI under `.github/workflows` (observation) | Correct: no `.github/` directory, no CI, no typecheck/lint script. |
| Historical risk: PvP reward farming / settlement idempotency (A-02) | Not open: settlement is guarded by `meta.rewarded` under a row lock; surrender/timeout seat unpaid; same-profile/guest unpaid; pair cap 3/day with an advisory lock. Tests pass. |
| Generated bundle/source drift (A-04) | `engine.js` and `admin-tools.js` are byte-identical to a fresh build. |
| Taxonomy elements `alchemy`/`wind` absent (snapshot) | Stale: production `element_matrix` includes both. |
| Hand max 5 (older docs) | Hand max is **10** in code and production (`game_rules.hand_max`). |
| Not mentioned in handoff | **New P1**: 5 public tables without RLS and full anon grants (S-01). Fix = migration 084 on this branch. |
