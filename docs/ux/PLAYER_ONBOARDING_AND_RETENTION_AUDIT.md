# Player Onboarding & Retention Audit — Public Beta 2026-12-30

**Prepared:** 2026-12-16  
**Product:** VAreCrazy Card Battles  
**Status:** Product analysis and hypotheses; not a measurement report  
**Target:** Public Beta on 2026-12-30  
**Owner direction:** A combined experience — collecting, strategic battles, Evolution/Fusion, characters/story, and community.

## 1. Executive summary

The project has substantial gameplay and supporting systems, but there is not yet enough verified player evidence to identify the single biggest reason people do not start or continue playing.

The immediate risk is therefore twofold:

1. A new player may face too many unfamiliar concepts before reaching a first satisfying battle.
2. The team may spend the remaining launch time improving features that developers value, without knowing which parts players actually enjoy or where they get stuck.

Treat the items in this document as **testable hypotheses**, not confirmed causes of churn. No conversion, churn, or retention rates are available in the supplied evidence.

### Highest-priority hypotheses to validate

| Priority | Hypothesis | Why it matters | Evidence status |
|---|---|---|---|
| H1 | A first-time visitor may not see one obvious next step into a playable match. | If the first action is unclear, the player may leave before experiencing the game. | Likely; validate with usability tests |
| H2 | Deck construction and game terminology may create too much work before the first battle. | A 40-card deck and multiple card categories can be intimidating to a new player. | Likely from system complexity; player impact unverified |
| H3 | Players may not understand why an action succeeds/fails or why they won/lost. | Unexplained outcomes feel arbitrary and discourage a second match. | Hypothesis; requires observation and event data |
| H4 | The game may not communicate its unique appeal quickly enough. | Players need a reason to choose this game over familiar card games. | Product positioning risk; unverified |
| H5 | Players may not have a clear next goal after their first match. | A completed match alone may not create a reason to return. | Hypothesis; requires player interviews and D1/D7 data |
| H6 | Matchmaking population may fragment across modes and rooms. | With a small launch population, queues can feel empty even if users are online. | Structural risk; validate with concurrency/queue telemetry |
| H7 | Mobile usability, loading, or connection issues may interrupt play. | The game is web-based and mobile experience matters. | Real-device testing remains outstanding |

## 2. Product identity and core loop

The owner wants VAreCrazy to combine all of these pillars:

1. **Collect** — discover and collect characters/cards.
2. **Strategy** — build a deck and make meaningful decisions in battle.
3. **Evolution** — use Evolution and Fusion to create stronger or different combinations.
4. **Universe** — connect with characters, Story Mode, community, and events.

Do not force the product to choose only one pillar. However, the first-time experience needs a clear primary loop:

**Enter → choose a ready-to-play deck → learn through a short battle → understand the result → choose a next goal.**

The other pillars should enrich this loop progressively. They should not all become prerequisites to the first match.

### Proposed positioning (draft, owner review required)

“VAreCrazy Card Battles is a fantasy card-battle universe where you collect characters, build strategies, evolve and fuse cards, and challenge other players.”

This is a positioning hypothesis, not approved marketing copy. Test whether new players understand it and can explain what makes the game interesting in their own words.

## 3. Why a potential player may not start

### 3.1 Unclear entry point
Potential symptoms:
- The visitor cannot tell which button starts a game.
- Navigation exposes many systems before explaining the main loop.
- The player cannot distinguish a quick first match from advanced systems.

Recommended direction:
- Make the first playable action visually obvious.
- Use one primary “Play” path for new players.
- Keep advanced navigation available without making it the first decision.

### 3.2 Too many decisions before the first match
Potential symptoms:
- A new player is asked to build a deck before understanding card roles.
- Deck rules, copy limits, Evolution Deck rules, and card ownership are presented all at once.
- Unfamiliar terms are not explained at the point of use.

Recommended direction:
- Provide a validated, ready-to-play Starter Deck.
- Explain only the rule needed for the current step.
- Allow full deck customization after the player has experienced a match.

### 3.3 Weak communication of value
Potential symptoms:
- The first screen lists features but does not explain why they are fun.
- Visitors cannot tell what is distinctive about VAreCrazy.
- Story, collection, and battle appear disconnected.

Recommended direction:
- Show a short, accurate explanation of the core loop.
- Use real game screenshots/art and real available features only.
- Do not advertise unavailable or disabled features as playable.

### 3.4 Access and device friction
Potential symptoms:
- Registration or account recovery is unclear.
- Loading or errors block the player.
- Mobile controls or landscape/portrait behavior are difficult.

Recommended direction:
- Minimize steps before first play where the existing account model permits.
- Explain account recovery clearly.
- Test on real Android/iOS devices, not only emulated viewports.
- Track loading failures and connection errors.

## 4. Why a new player may leave after the first battle

| Possible cause | What to observe | Potential response |
|---|---|---|
| They do not understand the result | Ask them to explain the decisive turn and result. | Clear battle summary and key-event explanation. |
| They feel the match was unfair | Ask whether the loss felt understandable and what they would change. | Explain mechanics; investigate balance only with evidence. |
| They cannot understand card text/effects | Observe hesitation, repeated opening of card details, or wrong actions. | Plain-language card explanations and contextual help. |
| The match takes too long or has too much waiting | Measure duration, idle time, and disconnects. | Improve pacing/feedback; do not change rules without approval. |
| They do not know what to do next | After the result, ask what they expect to do next. | A clear next action: rematch, practice, collection, deck, or invite. |
| Technical issue interrupts the match | Record device, browser, network symptoms, and error. | Fix reproducible blockers before launch. |

## 5. Why a player may not return

These are hypotheses to validate after launch, not assumptions to implement blindly.

- No meaningful collection or deck-building goal.
- No clear progression or feedback that a player is improving.
- PvP queues are slow or opponents are mismatched.
- Tournament or advanced modes are visible but unavailable/confusing.
- The social layer does not make it easy to invite or meet another player.
- Players feel compelled to complete chores rather than choosing to play.

Avoid adding daily chores, artificial scarcity, or reward inflation as a substitute for enjoyable gameplay.

## 6. Existing systems and prior work to verify before changing UX

The following are documented in the current audit branch and must be checked against current source, branches, and deployment status before implementation:

- `docs/PLAYTEST.md`: in-game bug report, room resume after refresh, return-to-lobby behavior, and a note that character abilities were hidden during the playtest because the documented effects were not executed by the engine at that point.
- `docs/PLAYTEST-CHECKLIST.md`: an older closed-playtest flow and operational checklist. Some instructions may be stale; verify current behavior before reusing.
- `docs/ux-ui/LOBBY_V2_AUDIT_2026-11-30.md`: prior Lobby/page-frame audit, real-data limitations, mobile/landscape notes, and tests.
- `docs/ux-ui/CMS_CARD_EXTENSIBILITY_AUDIT_AND_PLAN.md`: CMS compatibility and editor context; not a beginner tutorial specification.
- Branch `feat/ux-zero-confusion` exists. Inspect its commits/diff and compare with current main and the audit branch. A branch's existence does not prove its changes are merged, deployed, or still correct.
- Current `CLAUDE.md` records a request for real-phone and real-new-player testing. Confirm whether those tests have since occurred.

Do not assume an older document's numbers or release notes are current. Prefer current source, tests, current branch history, and verified live behavior.

## 7. Minimum experience recommended for Public Beta

Before a new player is asked to understand every system, they should be able to:

1. Recognize the main Play action.
2. Start with a prebuilt, legal deck.
3. Understand the immediate objective and whose turn it is.
4. Identify the available action and why an action is unavailable.
5. Understand the outcome of the battle.
6. Find a sensible next action.

A short guided first match is preferred over a long rules presentation. Tutorial steps must reflect actual engine rules and must not teach mechanics that are disabled or unsupported.

## 8. Research limitations

At preparation time:
- No verified visitor funnel, registration conversion, first-battle completion, D1, or D7 data was supplied.
- No verified player interview or beginner playtest results were supplied.
- The owner's answers were: player problem = unknown; most enjoyable feature = unknown; desired identity = a blend of all pillars.
- Therefore, this document ranks hypotheses by potential impact and testability, not by measured frequency.

Do not convert these hypotheses into claims such as “players leave because X” until supported by evidence.

## 9. Decision requested from the owner

After playtests, present:
- The top five observed blockers, with clips/notes or reproducible steps.
- The top three features testers found most compelling.
- The percentage/count completing first battle (with sample size).
- The exact changes needed before 2026-12-30.
- What should be deferred until after Public Beta.

Do not implement major UX redesign or gameplay changes without owner approval.
