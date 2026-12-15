# Beginner Playtest Plan — Public Beta 2026-12-30

**Prepared:** 2026-12-16  
**Suggested sample:** 5–8 first-time players for formative usability testing  
**Status:** Plan only; no sessions or results are claimed  
**Purpose:** Find where a new player gets stuck and what they enjoy before changing the game.

## 1. Research questions

1. Can a first-time visitor identify how to start?
2. Can they reach a first battle without coaching?
3. Can they select a legal deck without understanding every deck-building rule?
4. Can they understand the basic battle state and available actions?
5. Can they complete a battle?
6. Can they explain why the battle ended as it did?
7. Do they want to play another match? Why or why not?
8. Which pillar attracts them most: collecting, strategy, Evolution/Fusion, Story/characters, or social competition?

## 2. Participant criteria

- 5–8 people who have never played VAreCrazy Card Battles.
- Prefer a mix of digital card-game experience: none, casual, and experienced.
- Include phone users because the product is web-based and mobile access matters.
- Do not recruit only friends who already know the game's terminology.
- Record experience category, device, browser, and screen orientation. Do not collect unnecessary personal or sensitive data.

A small sample is useful for discovering usability problems, not for estimating population-wide conversion or retention.

## 3. Session setup

- Use a preview/staging environment or a specifically approved test route.
- Do not create destructive or artificial test activity in Production without owner approval.
- Prepare a known test account/deck and resettable test data where possible.
- Confirm the build and branch being tested.
- Ask permission before recording screen/audio. If recording is not permitted, take structured notes.
- One facilitator observes; a second note-taker is useful but optional.
- Do not teach or correct the player during the task. If they are completely blocked, note the block, then help only after recording it.

## 4. Session script (15–25 minutes)

### Intro (1 minute)
“Please use this game as you normally would. We are testing the game, not you. Say what you are looking for and what you think will happen when you tap something. I may not answer questions immediately because I want to understand what the interface communicates.”

### Task A — Start (up to 3 minutes)
“Imagine a friend sent you this game. Please start playing.”

Observe:
- What they notice first.
- Whether the primary action is obvious.
- Whether registration/account setup blocks them.
- Time to first playable screen.
- Any dead end or unexplained term.

### Task B — Choose a deck (up to 3 minutes)
“Choose a deck that you think is ready to play, then continue.”

Observe:
- Whether a ready-to-play deck is visible.
- Whether they understand deck validity and card ownership.
- Whether they attempt to build a deck before playing.
- Any confusing warnings or disabled actions.

### Task C — First battle (up to 10 minutes or one match)
“Play this match as best you can. Tell me what you think you can do now.”

Observe:
- Turn/phase understanding.
- Summon, attack, defense, and response timing.
- Card details and effect comprehension.
- Why a button/action is unavailable.
- Waiting, confusion, mistakes, accidental actions.
- Whether they can finish or become stuck.

Do not require them to learn every advanced mechanic in the first match. Record whether Evolution, Fusion, Spell, and Trap are encountered naturally and whether the UI explains them.

### Task D — Understand the result (2 minutes)
“Tell me why you think the match ended this way. What would you do differently next time?”

Observe:
- Whether win/loss and decisive events are understandable.
- Whether the player blames strategy, rules, card strength, or a possible bug.
- Whether they know what to do next.

### Task E — Motivation (3 minutes)
Ask:
1. “What part was most interesting?”
2. “What was most confusing or frustrating?”
3. “Would you play another match now? Why?”
4. “What would make you come back?”
5. “Would you invite a friend? What would you tell them?”

Do not lead the participant toward a preferred answer.

## 5. Observation sheet

Use one row per participant. Keep quotes anonymous.

| Field | Record |
|---|---|
| Participant ID | P01, P02, etc. |
| Card-game experience | None / casual / experienced |
| Device | Android / iOS / desktop |
| Browser + orientation | Actual details |
| Reached first battle? | Yes / No |
| Time to first battle | Minutes:seconds |
| Selected a legal deck? | Yes / No / needed help |
| Completed battle? | Yes / No / technical failure |
| Biggest blocker | Exact screen/action |
| Most confusing term/mechanic | Exact term |
| Most enjoyable feature | Participant's own words |
| Wants another match? | Yes / No / unsure + reason |
| Would invite a friend? | Yes / No / unsure + reason |
| Severity | Blocker / major friction / minor friction |

### Severity definitions
- **Blocker:** Cannot continue without facilitator intervention or a defect.
- **Major friction:** Continues, but confusion or repeated errors materially harms the experience.
- **Minor friction:** Hesitation or unclear wording with an easy workaround.

## 6. Success criteria for this small test

Use these as proposed launch targets, not as already achieved results:

- At least 5 of 8 participants can find and start a first battle without help.
- At least 5 of 8 can select a legal starter deck without help.
- At least 5 of 8 can complete the tested battle, unless a documented technical failure blocks them.
- Most participants can explain the immediate objective and the result in their own words.
- No repeatable P0 usability blocker remains on the first-play path.

If sample size differs, report raw counts and denominators. Do not turn a small sample into a statistically representative percentage.

## 7. After the session

Within the same day:
1. Group observations by screen and task.
2. Separate usability problems from game-rule misunderstandings and technical defects.
3. Identify repeated blockers and their evidence.
4. Rank by impact on first battle and implementation effort.
5. Propose the smallest safe fixes.
6. Re-test the changed flow with at least 3 fresh participants if time permits.

## 8. Test result template

```text
Session date:
Build / branch:
Environment:
Participants:
Completed first battle: __ / __
Median time to first battle:
Repeated blockers:
Most enjoyable features:
Top reasons for not continuing:
Technical failures:
Recommended P0 fixes:
Recommended P1 fixes:
Deferred items:
Evidence links / screenshots:
```

## 9. Guardrails

- Do not coach participants during the observation task.
- Do not change HP/ATK, card balance, or core rules as a usability shortcut.
- Do not imply unsupported effects are active.
- Do not test new features in Production without approval.
- Do not collect personal information that is not necessary.
- Do not fabricate participant feedback or test results.
