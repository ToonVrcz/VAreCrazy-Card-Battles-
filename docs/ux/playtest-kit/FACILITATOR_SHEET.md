# Beginner playtest — facilitator sheet (5–8 first-time players)

Protocol: `docs/ux/BEGINNER_PLAYTEST_PLAN.md`. This sheet is the one-page version to hold during a session. Nothing here is a result.

## Before
- Test URL: the Vercel preview/production link agreed with the owner (write build/commit here: ________).
- Use a brand-new browser profile or private tab so the guest profile is new. Note: it creates a real guest profile in the database the build points to. Use a preview only if the owner approves; otherwise accept one extra guest profile per tester and mark them as test.
- Ask permission before recording. If no recording, take notes on the form.
- Do not teach. If blocked > 60 s, note the exact screen, then give the smallest hint and mark "hint given".

## Say (verbatim)
"We are testing the game, not you. Please think out loud: what you are looking for and what you expect to happen. I may not answer questions right away, because I want to see what the screen tells you."

## Tasks (time-box; record start/stop seconds)
- A (3 min) "A friend sent you this game. Start playing." — record: first thing noticed, time to first playable screen, any dead end.
- B (3 min) "Pick a deck you think is ready to play and continue." — did they find the starter/auto deck? did they try to build one?
- C (≤10 min or one match) "Play this match as well as you can. Say what you think you can do." — record: turn/phase understanding, first summon, first attack, any unexplained disabled button, accidental taps, stuck points, finished y/n.
- D (2 min) "Why do you think the match ended this way? What would you do differently?" — record own words.
- E (3 min) Questions: most interesting part? most confusing? play another match now (y/n, why)? what would make you come back? would you invite a friend, what would you tell them?

## After each session
Fill one row in `OBSERVATION_FORM.csv` the same day. Keep quotes short and anonymous. Never write names, emails or recovery codes.

## Reporting rules
- Report counts with the sample size ("4 of 6"), not percentages of the population.
- A blocker = ≥2 testers stuck at the same screen, or 1 tester fully blocked. Everything else is a note.
- Separate "observed" from "my guess".
- Compare with funnel events (`docs/ux/funnel-queries.sql`) only after migration 085 is live.
