# UX state matrix — verified 2026-12-16

Verified against git (branch ancestry vs `main`), `public/play.html` source, tests and Vercel deployments. Not verified on a real phone.

| Item | Status | Evidence |
|---|---|---|
| Zero-Confusion UX round (draw confirm, "ใช้ไม่ได้: เหตุผล", retry pattern, keyboard/zoom/reduced-motion, 7-day login) | merged + deployed | `feat/ux-zero-confusion`, `feat/ux-audit-complete` are ancestors of `main`; markers present in play.html; Vercel production READY |
| Beginner UX P0/P1 (easy bot default, guide primary button, per-chapter progress, next-steps card, recovery-code toast, glossary in Settings) | merged + deployed, not verified on a real phone | `feat/beginner-ux` merged (main 3f6d8bf); tutorial-e2e passes at 844x390 and 390x844; XSS lint 124/124 |
| Dedicated "attacked / defend" tutorial chapter | missing | only a 1-card debrief after the first game |
| Funnel analytics (`player_events`, `/api/play/track`, client `track()`) | branch-only (`feat/funnel-analytics`), migration 085 NOT applied | tests/player-events.test.ts |
| Beginner playtest | not run (no participants yet) | kit in `docs/ux/playtest-kit/` |
| Real-device smoke test | not run | `docs/system-audit/BETA_DEVICE_CHECKLIST.md` (branch `tools/load-http`) |
| Real 100-concurrent load test | not run (owner: not yet; paid staging declined) | local PGlite sim only |
| Tournament | deployed, flag OFF | keep OFF until browser e2e on real devices + owner OK |
| Story | deployed, flag ON (2026-12-14) | |
| Audit P3 fusion fixes E-02/E-03 | merged + deployed (edge v64) | supersedes the "low-severity gap" line in the launch handoff |
| Migration 084 (RLS) | applied 2026-12-15 | |

Stale notes to ignore: "Known: N tests fail on main" lines in CLAUDE.md status blocks older than 2026-12-10 (suite is green: 108 files / 980 passed); `docs/PLAYTEST-CHECKLIST.md` is the older closed-playtest flow.

## Production snapshot (read-only SELECT, 2026-12-16)
113 profiles (61 created in the last 7 days; includes team/test profiles, cannot be separated), 14 PvP matches (8 paid), 7 profiles in PvP, 7 in Story, 1 bug report. Bot games, visits and returns are not recorded anywhere, so conversion and D1/D7 cannot be computed yet.
