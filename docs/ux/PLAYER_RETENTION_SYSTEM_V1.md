# VAreCrazy Player Retention System v1.0

**Prepared:** 2026-12-16  
**Owner:** Project Owner  
**Status:** Strategy and audit brief only — no implementation authorized by this document  
**Related target:** Public Beta 2026-12-30

## 1. Objective

Help a new player move from a first visit to a satisfying first battle, then understand why another session is worth their time.

Retention must come from a clear game loop, meaningful progress, strategic discovery, collection, story, and social play — not from coercive streaks, excessive chores, artificial scarcity, or reward inflation.

The central product question is:

> After a player finishes a battle, can they immediately understand what they achieved and what worthwhile thing they can do next?

## 2. Product principles

1. **First battle before feature depth.** A new player should reach a legal, playable match without having to understand every advanced system.
2. **One clear next step.** Avoid presenting a wall of missions, shops, modes, and notifications after a match.
3. **Progress must be legible.** Show what changed, why it changed, and what milestone is closer.
4. **Use the existing game identity.** Connect collecting, strategic battles, Evolution/Fusion, Story/characters, and community rather than privileging only one pillar.
5. **Respect player time.** No punishment for missing a day; no mandatory daily grind.
6. **Fairness first.** Retention rewards must not create pay-to-win pressure, reward exploits, or undermine PvP integrity.
7. **Evidence before redesign.** Treat all proposed churn causes as hypotheses until supported by observation or analytics.

## 3. The retention loop

### A. Before the first battle
- Identify the primary action for a first-time player.
- Offer or clearly identify a ready-to-play legal deck, if the existing system supports it.
- Explain only the minimum concepts needed to begin.
- Avoid forcing a new player through optional collection, shop, or deck-management flows before play.

### B. During the battle
- Make the current phase, available actions, and action restrictions understandable.
- Explain unavailable actions with concise reasons where the engine already knows the reason.
- Keep advanced mechanics discoverable without requiring them in the first match.
- Do not change battle rules, card stats, HP, ATK, timing, or engine behavior as part of this proposal.

### C. Immediately after the battle — highest-priority opportunity
Design an evidence-based post-battle summary that may include, where supported by existing data:
- Match result and a concise explanation of the decisive event.
- Rewards/EXP actually granted, not merely promised.
- Daily/weekly mission progress, if those systems are active and reliable.
- Collection or deck milestone progress, only when a real milestone changed.
- One recommended next action, selected from the player's actual state.

Possible next actions (examples, not a fixed UI specification):
- Play another match.
- Continue a relevant mission.
- Review or improve the deck.
- Continue a Story chapter.
- View a newly acquired card.
- Invite or challenge a friend.

Do not show all options equally. Recommend one primary next action and keep secondary navigation available.

### D. Across the next several sessions
Give players goals at three horizons:
- **Immediate (one session):** play another match, understand a card, or make a small deck adjustment.
- **Near-term (several sessions / 2–7 days):** finish a meaningful mission, make progress toward a collection target, improve a deck, or advance a Story objective.
- **Long-term:** develop a recognizable deck strategy, complete a collection set or Story arc, master advanced mechanics, or participate in fair competition.

These are goal categories, not a request to add new currencies, progression systems, or time gates.

## 4. Proposed experience pillars

### Pillar 1 — First-session clarity
Desired outcome: a first-time visitor can start and complete a first match with minimal or no facilitator help.

Audit questions:
- Is the primary play action obvious?
- Is there a valid starter/ready deck path?
- How many decisions are required before the first match?
- Does the tutorial explain only what is needed at the right moment?
- Can a first-time player tell what to do on each turn?

### Pillar 2 — Post-battle next goal
Desired outcome: the player understands the result and has a relevant reason to continue.

Audit questions:
- Is the result understandable?
- Are rewards and mission progress accurate and idempotent?
- Does the game show meaningful progress rather than generic celebration?
- Is there a single useful next action?
- Does the action route work on desktop and mobile?

### Pillar 3 — Collection with purpose
Desired outcome: collection progress creates discovery and planning, not confusion or grind.

Audit questions:
- Can players see what they own and what they are missing?
- Are acquisition methods accurate and visible?
- Can players identify a realistic target card or set?
- Does collection connect to deck-building and strategy?
- Are duplicate limits, rarity, and reward sources clear?

Do not add a new card acquisition mechanic or alter drop rates/prices without separate owner approval.

### Pillar 4 — Deck identity and mastery
Desired outcome: players feel that a deck is theirs and can understand how it performs.

Audit questions:
- Can players name, save, and recognize their decks?
- Are deck legality and missing-card explanations clear?
- Are match records or deck statistics already available and trustworthy?
- Can players understand a useful improvement without the UI implying an unverified optimal strategy?

Avoid building a complex analytics dashboard before validating that players need it.

### Pillar 5 — Story, characters, and universe
Desired outcome: Story gives players a meaningful reason to explore characters and return.

Audit questions:
- Is the next Story objective clear?
- Does Story progress persist correctly?
- Are rewards and unlock conditions explicit?
- Does Story complement rather than obstruct the core battle loop?

### Pillar 6 — Community and fair competition
Desired outcome: players can find people to play with and have a reason to share the experience.

Audit questions:
- Can players invite friends and understand room status?
- Is matchmaking population fragmented across modes?
- Are ranking and Tournament states accurately represented?
- Are rewards resistant to farming and abuse?
- Are social features safe and usable on mobile?

Do not enable gated Tournament functionality merely to increase engagement.

## 5. Priority proposal for the Public Beta window

Priorities below are recommendations to validate against the current code and live product. They are not permission to implement.

### P0 — Must understand and complete the core loop
1. First-time player path to a legal first match.
2. Battle state and available-action clarity.
3. Clear post-battle result and truthful reward display.
4. One context-aware next action after the match.
5. Verify existing mission/reward flows for correctness and exploit resistance.
6. Mobile smoke test of the first-session and post-battle flows.

### P1 — Add visible meaning to existing progress
1. Make existing collection goals and acquisition paths easier to understand.
2. Surface relevant existing mission progress at the right moment.
3. Make deck identity, legality, and available deck information easier to understand.
4. Clarify Story continuation and saved progress.
5. Improve friend invitation and room discovery if playtest evidence identifies friction.

### P2 — Defer until evidence supports the investment
1. Large achievement trees.
2. Battle Pass or additional progression currencies.
3. Complex deck-performance dashboards.
4. New streak systems or time-limited pressure.
5. Major Tournament/season redesign.
6. Broad UI redesign unrelated to observed blockers.

## 6. First seven days — illustrative journey, not a forced schedule

| Session | Possible player goal | Product responsibility |
|---|---|---|
| First visit | Start and finish one match | Clear entry, ready deck, contextual guidance |
| Next session | Play again or understand a card | Clear post-match next action |
| Early return | Complete a relevant existing mission | Show progress and accurate claim state |
| Deck session | Adjust a deck with purpose | Explain legality and collection constraints |
| Discovery session | Try Story or an advanced mechanic | Explain the value and entry point |
| Social session | Play with a friend | Make invite/join flow understandable |
| Ongoing play | Choose a personal longer-term goal | Show collection, deck, Story, or competition progress |

Do not require daily attendance. A player who returns after several days should still understand where they left off.

## 7. Measurement plan

First inspect existing analytics, telemetry, match history, and event infrastructure. Do not add a paid analytics provider or a Production migration without explicit approval.

Recommended measures:
- First-visit to first-battle-start conversion.
- First-battle completion rate.
- Second-match rate within the same session.
- D1 and D7 return rates, defined by consistent cohort windows.
- Median time from first visit to first battle.
- Percentage of completed matches with a valid next action shown.
- Next-action selection rate, split by action type.
- Battle abandonment and connection/error rates.

For every rate, record numerator, denominator, cohort definition, and time window. Do not infer retention from raw visits or total matches alone. Minimize personal data and ensure telemetry failure never blocks gameplay or settlement.

## 8. Beginner playtest

Use the existing protocol in docs/ux/BEGINNER_PLAYTEST_PLAN.md. Target 5–8 first-time players if available.

Observe without coaching:
1. Can they find how to start?
2. Can they reach a legal deck and begin?
3. Can they understand the current battle objective?
4. Can they finish a match?
5. Can they explain the result?
6. Do they want another match?
7. What specifically would make them return?

Record actual counts, time-to-task, observed blockers, and anonymous quotes. If participants are unavailable, mark the test as not run. Do not invent findings or treat a small formative sample as statistically representative.

## 9. Required audit of existing implementation

Before recommending code changes, Claude must inspect source, tests, feature flags, and the currently deployed state. Reconcile at least:
- First-time entry, tutorial, and starter/ready-deck path.
- Battle completion, result screen, rematch/replay/navigation.
- Reward and EXP settlement, idempotency, and anti-farming protections.
- Daily missions and claim flow.
- Collection, card acquisition, shop, and deck builder.
- Deck manager and any existing match/deck statistics.
- Story progression and persistence.
- Friend invites, online rooms, ranking, and Tournament gates.
- Existing telemetry and bug-reporting paths.
- Portrait and landscape behavior on actual mobile devices.

For each item, classify:
- Implemented and verified live.
- Implemented but not verified live.
- Branch-only / PR-only.
- Implemented but untested.
- Missing.
- Stale or superseded documentation.

For each recommendation, cite the exact source files, relevant tests, branch/commit, and live verification evidence where available. Do not rely on old status notes alone.

## 10. Required deliverables from Claude

Produce a concise Thai report containing:
1. Current retention-feature implementation matrix.
2. Confirmed defects vs unverified hypotheses.
3. Beginner playtest status and evidence.
4. Current post-battle flow and its biggest friction points.
5. Top five evidence-backed blockers to another session.
6. Smallest safe P0/P1 proposal, with files likely to change and estimates.
7. Test plan and acceptance criteria.
8. Risks to the 2026-12-30 Public Beta.
9. Exact decisions that require owner approval.

Recommend one small vertical slice first: **first battle → understandable result → accurate progress → one relevant next action**.

## 11. Acceptance criteria for the first vertical slice

The proposal should only be considered ready for implementation when:
- The existing flow and code ownership are mapped.
- The next action is selected from real player state, not hard-coded misleading promises.
- Rewards/progress displayed match server-authoritative settlement.
- No duplicate reward claim or farming path is introduced.
- Mobile portrait and landscape behavior is specified and testable.
- Existing gameplay rules, HP, ATK, card data, and economy values remain unchanged.
- Unit/integration/E2E tests are identified.
- Any required Production data/schema/service change is separately called out for owner approval.

## 12. Non-negotiable owner constraints

- Never change HP or ATK.
- Do not change core gameplay rules, card effects, card data, reward values, drop rates, prices, or economy balance without explicit owner approval.
- No Production writes, migrations, or data changes without explicit owner approval.
- Do not deploy, merge, or push to main until the owner explicitly says **“Deploy”**.
- Work on an isolated branch and use a reviewable PR.
- No paid services or recurring costs without asking.
- Preserve server-authoritative battle and reward settlement.
- Do not collect unnecessary personal data.
- Do not duplicate systems that already exist.
- Do not implement this strategy yet. First deliver the source-backed audit and smallest safe proposal.

---

**North-star outcome:** A player finishes a battle, understands what happened, sees real progress, and can identify one worthwhile next step — without feeling forced to grind.
