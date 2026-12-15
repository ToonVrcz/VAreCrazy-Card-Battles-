# Pre-Launch UX Priority Plan — 2026-12-16 to 2026-12-30

**Target:** Public Beta 2026-12-30  
**Audience:** General public  
**Expected launch-day users:** approximately 100 total; owner also wants planning for up to 100 concurrent users  
**Status:** Prioritized proposal, subject to source verification and owner approval

## 1. Decision principle

Protect the core game and remove friction from the first successful battle. Do not attempt to ship every long-term retention feature before launch.

### P0 — Must be resolved or explicitly gated before public launch

| Item | Why | Acceptance evidence |
|---|---|---|
| First-play path is clear | A new visitor must know how to start. | Fresh tester reaches first battle without facilitator help. |
| Legal Starter Deck / ready-to-play path | Avoids requiring deck-building expertise before play. | Fresh profile can select a legal deck and start. |
| Battle state and action clarity | Players must know whose turn it is, what they can do, and why an action is blocked. | First-time testers complete core actions without repeated unexplained confusion. |
| Battle completion and result clarity | A match must end reliably and explain the outcome. | E2E test plus observed user can explain result. |
| Critical technical/security defects | Public users must not be exposed to confirmed critical vulnerabilities or data-loss bugs. | Reproducible tests and evidence that confirmed blockers are fixed. |
| Real-device smoke test | Emulated viewports do not prove Android/iOS behavior. | At least one real Android and one real iOS test if devices are available; report limitations if not. |

### P1 — Strongly recommended if time allows

- Contextual card explanations and concise glossary for unfamiliar terms.
- A short guided first battle based on verified engine rules.
- Battle result explanation (decisive events, not a full strategy coach).
- A clear next step after a match: play again, collection, deck, or invite.
- Clear disabled/locked feature messaging.
- Better error and reconnect messaging.
- A small invite/friendly-play path if existing functionality is stable.

### P2 — Defer until after Public Beta

- Large achievement trees and daily/weekly mission expansion.
- Complex reward loops, battle pass, gems, or new currencies.
- Advanced recommendation systems.
- Large tutorial campaign covering every advanced mechanic.
- Major Lobby redesign or full navigation rewrite.
- New modes/features whose stability is not proven.

## 2. Prior work — avoid duplication

Verify before changing:
- Branch `feat/ux-zero-confusion` (inspect exact diff and commits).
- `docs/PLAYTEST.md` and `docs/PLAYTEST-CHECKLIST.md`.
- `docs/ux-ui/LOBBY_V2_AUDIT_2026-11-30.md`.
- Current `public/play.html`, generated bundles, and relevant tests.
- Current live behavior only through approved read-only/smoke-test procedures.

Mark each candidate task as:
- already implemented and tested;
- implemented but not verified;
- branch-only / not merged;
- deployed and verified;
- still missing;
- stale or superseded.

A branch name or old release note is not proof of live status.

## 3. Schedule

| Date | Focus | Required output |
|---|---|---|
| Dec 16–18 | Source/branch review + beginner playtest | Current-state matrix, 5–8 playtest observations if participants available, top blockers |
| Dec 19–21 | P0 fixes only | Small isolated PRs, tests, preview evidence |
| Dec 22–25 | Re-test + gameplay/technical verification | Fresh-player retest, regression results, unresolved-risk list |
| Dec 26–28 | Operational readiness | Real-device smoke test, infrastructure load-test report, monitoring/backup/rollback checklist |
| Dec 29 | Go / No-Go | Signed-off launch gate with evidence |
| Dec 30 | Public Beta | Controlled launch, monitoring, incident response |

If testing or a P0 fix cannot be completed in time, do not silently waive it. Either disable/gate the affected feature or recommend delaying launch.

## 4. Launch audience and load assumptions

Owner expectation is approximately 100 total players on launch day and also wants the system planned for 100 concurrent users. This is a planning assumption, not measured demand or proven capacity.

Existing local simulation recorded 50 rooms / 100 players for 60 seconds with 0 application errors using in-memory PGlite. It does **not** prove real Supabase/Vercel capacity. The audit explicitly says real staging infrastructure load testing is still required.

Required:
- Run a controlled test against a staging Supabase/Vercel environment, not Production unless separately approved.
- Test 100 concurrent users as the target and optionally 150 as a stress test if safe and affordable.
- Measure error rate, p50/p95/p99 latency, edge CPU/timeouts, database connections, polling load, reconnect behavior, and egress.
- Document hosting plan limits and rollback/feature-flag procedures.
- Do not claim capacity from local PGlite simulation alone.

## 5. Feature gating

- Story feature flag is ON according to the 2026-12-15 audit notes; verify current state before launch.
- Tournament feature flag is OFF according to the same audit notes. Keep it off until browser E2E and owner approval are complete.
- Do not expose or promote any feature as available if its flag is off or its live behavior has not been verified.
- Do not activate features solely to make the launch menu look complete.

## 6. Go / No-Go gates

Public Beta should proceed only when:
1. No confirmed unresolved P0 security or data-integrity issue remains.
2. A new player can reach and complete a first battle using the supported path.
3. Battle settlement and rewards are correct and idempotent.
4. Core gameplay regression tests pass.
5. Critical live routes/features are verified.
6. Backup and rollback procedures are known and tested where practical.
7. The team has monitoring and a clear way for players to report issues.
8. Infrastructure capacity has been tested on staging at the agreed concurrency target, or the owner explicitly accepts a lower, evidence-based cap.

Do not use an arbitrary overall “completion percentage” as a substitute for these gates.

## 7. Change control

- No HP/ATK changes.
- No core gameplay rule changes without owner approval.
- No Production writes or migrations without explicit approval.
- No deploy or merge to `main` until the owner explicitly says “Deploy”.
- Keep work in isolated branches and submit small reviewable PRs.
- Rebuild generated bundles when source changes require it.
- Run relevant tests and regression tests.
