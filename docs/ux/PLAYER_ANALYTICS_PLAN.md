# Minimal Player Analytics Plan — Public Beta 2026-12-30

**Prepared:** 2026-12-16  
**Status:** Proposal only; no analytics implementation or Production data changes  
**Goal:** Replace guesses about acquisition, first-play friction, and retention with a small set of reliable measurements.

## 1. Questions the data must answer

1. How many visitors reach the game?
2. How many complete registration/profile creation?
3. How many start their first battle?
4. How many complete that battle?
5. Where do players abandon the first-play journey?
6. Which major feature areas are used?
7. How many players return on the next day and within seven days?
8. Are errors, matchmaking waits, or disconnects preventing play?

Do not collect analytics simply because an event can be tracked. Each event must support a product or reliability decision.

## 2. Minimum event set

| Event | When | Minimum properties |
|---|---|---|
| `game_opened` | Play page opens | anonymous player/profile ID if available, session ID, client version, device class |
| `profile_created` | Profile creation succeeds | pseudonymous player ID, creation method |
| `first_battle_started` | First battle starts | pseudonymous player ID, mode, deck ID or starter-deck flag |
| `battle_started` | Any battle starts | match ID, mode, opponent type |
| `battle_completed` | Match settles | match ID, mode, duration bucket, outcome, turn count |
| `battle_abandoned` | Match ends without normal completion or player leaves | match ID, reason category |
| `tutorial_step_completed` | A guided lesson is completed, if tutorial exists | tutorial version, step ID |
| `feature_opened` | A key feature is opened | allowlisted feature key (collection/deck/story/tournament/shop/profile) |
| `next_action_selected` | Player chooses a post-match action | action key (play again/deck/collection/lobby/invite) |
| `client_error` | User-visible client error | stable error code, route, client version |
| `connection_issue` | Connection/reconnect failure | category, route, retry count bucket |

If the existing database already records an equivalent event reliably, reuse it instead of creating duplicate tracking.

## 3. Funnel definitions

Use consistent definitions and a fixed reporting window.

- **Visitor → profile:** unique eligible visitors with `profile_created` / unique visitors with `game_opened`.
- **Profile → first battle:** unique profiles with `first_battle_started` / unique profiles created in the same cohort.
- **First battle completion:** unique first battles with `battle_completed` / unique first battles started.
- **D1 return:** eligible new profiles with a new session on the next calendar day (or a clearly documented 24-hour definition). Choose one definition and keep it consistent.
- **D7 return:** eligible new profiles with a new session on day 7 (or a documented 7-day window). Do not mix definitions.
- **Feature engagement:** unique active players opening a feature / unique active players in the same period.

Always report the numerator, denominator, time window, and cohort. Do not compare cohorts with different definitions.

## 4. Privacy and data minimization

- Use existing pseudonymous player/profile IDs; do not put names, emails, recovery codes, tokens, IP addresses, or free-form chat in analytics events.
- Do not store card deck contents or detailed player behavior unless a specific decision requires it.
- Prefer allowlisted categorical values over arbitrary strings.
- Apply a retention period and access controls before enabling collection.
- Keep operational/security logs separate from product analytics.
- Do not expose analytics events to public endpoints.
- Confirm applicable privacy notice/consent requirements with the owner before enabling analytics.

## 5. Reliability requirements

- Events must be idempotent or deduplicated where retries can occur.
- Do not let analytics failure block login, battle actions, or match settlement.
- Avoid synchronous writes on high-frequency polling paths.
- Batch or enqueue events only if the current architecture supports it safely.
- Define what happens when the analytics store is unavailable.
- Test that events do not create extra reward, economy, or match-settlement side effects.

## 6. Existing data to inspect before adding anything

Inspect whether these current records already answer some questions:
- Profile creation / player records.
- Room and match history.
- PvP match settlement and player rows.
- Economy ledger and mission progress.
- Existing bug report records.
- Existing client/server error logging and Vercel/Supabase logs.

The current system already has game and economy data, but this does not automatically mean it has a complete visitor-to-retention funnel. Identify exact tables/columns and their limitations before proposing schema changes.

## 7. Launch dashboard (minimum)

A daily report for the owner should show:
- Unique game opens.
- New profiles.
- First battles started.
- First battles completed.
- First-battle completion rate.
- Returning profiles (D1/D7 once cohorts mature).
- Battle errors/disconnects.
- Matchmaking wait-time distribution, if measured.
- Top feature areas by unique players.

For a small Public Beta, a simple private report is sufficient. Do not build a large analytics dashboard before validating that the events are correct.

## 8. Implementation decision

Before coding, Claude must return:
1. Existing telemetry and tables that can be reused.
2. Missing events and why they are necessary.
3. Proposed event schema and privacy implications.
4. Estimated cost and operational impact.
5. Tests for deduplication, failure isolation, and data access.
6. Whether any migration is required.

No Production write, migration, new paid analytics service, or privacy-sensitive tracking without explicit owner approval.
