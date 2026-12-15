# Claude Handoff — Public Beta Player Experience (2026-12-16)

Read this document first, then follow the linked documents in order.

## Target and owner direction

- Public Beta target: **2026-12-30**.
- Audience: general public.
- Expected launch-day players: approximately 100; plan for up to 100 concurrent users.
- Product identity: a blend of collectible cards, strategic battles, Evolution/Fusion, Story/characters, and community.
- Current player evidence: the owner does not yet know the main player blocker or the most enjoyable feature. Do not invent answers.

## Required reading order

1. `CLAUDE.md` — current operational rules and project status.
2. `docs/launch/PUBLIC_BETA_2026-12-30_HANDOFF.md` — complete launch context, verified status, constraints, and acceptance gates.
3. `docs/system-audit/FULL_GAME_AUDIT.md` — existing source/read-only Production audit; reconcile dates and findings.
4. `docs/system-audit/TEST_BASELINE.md` and `docs/system-audit/HANDOFF_ERRATA.md` — recorded test baseline and corrections.
5. `docs/ux/PLAYER_ONBOARDING_AND_RETENTION_AUDIT.md` — hypotheses about why people may not start, finish, or return.
6. `docs/ux/BEGINNER_PLAYTEST_PLAN.md` — actual research protocol.
7. `docs/ux/PLAYER_ANALYTICS_PLAN.md` — minimum funnel and retention measurement proposal.
8. `docs/ux/PRE_LAUNCH_UX_PRIORITY_PLAN.md` — priority and schedule.
9. Existing UX documents: `docs/PLAYTEST.md`, `docs/PLAYTEST-CHECKLIST.md`, `docs/ux-ui/LOBBY_V2_AUDIT_2026-11-30.md`, `docs/ux-ui/CMS_CARD_EXTENSIBILITY_AUDIT_AND_PLAN.md`.

## First task — audit before implementation

Inspect:
- `main`
- `audit/full-game-2026-12-15`
- `feat/ux-zero-confusion`
- any related open PRs and current deployed state

Create a matrix showing each relevant UX change as:
- merged and deployed;
- merged but not verified live;
- branch-only;
- implemented but untested;
- missing;
- stale/superseded.

Do not assume a branch name, old checklist, or previous assistant summary proves a feature is live.

Then:
1. Re-run relevant tests or state clearly why they cannot be run.
2. Arrange 5–8 first-time player tests if participants are available. If not, report as pending.
3. Identify the top five observed blockers and the top three player-attraction features.
4. Separate confirmed defects from hypotheses.
5. Propose the smallest P0/P1 fixes that can be safely completed before 2026-12-30.
6. Report estimates, dependencies, and what should be gated/deferred.

## Do not implement yet

The first deliverable is an evidence-backed report and implementation proposal. Wait for the owner to approve scope before major UI, gameplay, analytics, or schema work.

## Hard constraints

- Never change HP/ATK.
- No core gameplay rule changes without explicit owner approval.
- No Production writes or migrations without explicit owner approval.
- No deploy, merge, or push to `main` until owner says **“Deploy”**.
- Use isolated branches and reviewable PRs.
- Do not add paid services or recurring costs without asking.
- Do not collect unnecessary personal data.
- Preserve the existing architecture, design language, and generated-bundle workflow.
- Keep the owner-facing summary in concise Thai.

## Required report back

Reply in Thai with:
- current UX implementation matrix;
- test/playtest status;
- confirmed blockers vs hypotheses;
- top player attraction features with evidence;
- P0/P1/P2 recommendations;
- remaining risk to the Dec 30 Public Beta;
- exact owner decisions required.

The objective is to make the first battle clear, satisfying, and repeatable while preserving VAreCrazy's strategic depth and identity.
