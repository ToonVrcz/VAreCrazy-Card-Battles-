# VAreCrazy Card Battles — Adventure Mode: The Lost World
## Complete Design & Development Handoff

- **Document version:** 1.0
- **Status:** Design proposal / technical audit required
- **Project owner:** Toon
- **Design direction:** Ball (ChatGPT)
- **Implementation owner:** Claude
- **Target repository:** `ToonVrcz/VAreCrazy-Card-Battles-`
- **Target branch:** `main`
- **Document purpose:** Consolidate the Adventure Mode concept, world design, stage map, boss roster, guide characters, tutorial philosophy, UX/UI requirements, technical constraints, testing plan, and implementation roadmap.

> **Important:** This document records the design direction discussed so far. It is not blanket approval to implement every feature. Claude must first audit the existing repository and return a technical plan. The Project Owner must approve implementation before code, database, API, or production changes begin.

---

# 1. Project Overview

## 1.1 Core concept

Adventure Mode is a new gameplay-first adventure campaign for VAreCrazy Card Battles. The player travels through a world divided into five regions, completes stages, learns the card game's systems through actual battles, and encounters the game's Level 15 character cards as opponents and bosses.

The player chooses one guide from four characters: **Toon, Nu, Add, or Ball**. The selected guide accompanies the player, provides short contextual dialogue, and helps explain mechanics. The guide choice is intended to change dialogue and personality presentation, not card statistics, battle advantages, or rewards.

The initial concept uses the 42 Level 15 character cards currently found in the repository seed data as the starting Boss Collection roster. The count and availability must be validated against the current CMS and production data before implementation.

Adventure Mode must feel like an adventure game in which players naturally learn the card game. It must not feel like a long tutorial or a sequence of text screens.

## 1.2 Product goals

1. Teach new players the game through short, practical interactions.
2. Reduce the difficulty of the first experience for players unfamiliar with card games.
3. Give players a clear reason to continue from one stage to the next.
4. Create a sense of travel, discovery, and character encounters.
5. Give players a long-term collection goal through the Boss Collection.
6. Introduce game systems in a controlled order.
7. Encourage players to return and complete optional content.
8. Prepare players to understand the core game before entering PvP or other modes.

## 1.3 Target players

- Players who have never played a card battle game.
- Players who do not yet understand the battle flow.
- Players who want to practice before entering PvP.
- Players who enjoy character collections and progression.
- Existing players who want additional challenges and collectibles.

## 1.4 Design principles

- **Learn by Playing:** teach through actions, not long explanations.
- **Progressive Learning:** introduce one or a small number of related mechanics at a time.
- **Short Dialogue:** default to one or two concise dialogue bubbles per event.
- **Clear Objectives:** players should always understand the immediate goal.
- **Meaningful Progression:** each completed stage should visibly advance the journey.
- **Replayable:** allow players to revisit stages under clearly defined reward rules.
- **Expandable:** support additional regions, stages, and bosses in the future.
- **Fairness:** guide selection must not create an unfair gameplay or reward advantage.
- **Compatibility:** reuse existing game systems wherever practical.

---

# 2. Relationship to the Existing Story Mode

Adventure Mode is a separate mode and must not overwrite or disrupt the existing Follow You Story / Story Mode.

## 2.1 Separation requirements

- Do not rewrite, delete, or replace existing Follow You Story content.
- Do not reset or overwrite existing Story progress.
- Do not assume Adventure and Story can share progression records without auditing the current implementation.
- Inspect the existing Story Hub and story feature flags before proposing integration.
- Adventure Mode must be independently accessible and independently testable.
- If a link from the existing hub is appropriate, add it only after reviewing the current navigation architecture and receiving approval.

## 2.2 Mode distinction

| Topic | Existing Story Mode | Adventure Mode |
|---|---|---|
| Primary purpose | Tell the existing narrative | Teach gameplay through adventure |
| Main format | Story / visual novel | RPG-style progression and card battles |
| Content | Existing authored story | Regions, stages, challenges, bosses |
| Learning | Incidental to the story | Explicitly progressive and action-based |
| Progress | Existing Story progress | Separate Adventure progress |
| Replay | Existing behavior | Replay stages under defined reward rules |

---

# 3. World Design — THE LOST WORLD

## 3.1 World overview

**World name:** THE LOST WORLD

The Lost World is an adventure setting divided into five regions. Each region has its own atmosphere, opponents, learning objectives, and guardian encounter. The player travels through all five regions, gradually learning the game's systems and eventually facing a final guardian.

## 3.2 Five-region overview

| Region | Name | Theme | Learning purpose |
|---|---|---|---|
| 1 | Beginning Land | Village, grasslands, small forests, training grounds | Learn the basics |
| 2 | Battle Frontier | Rocky valleys, fortresses, arenas | Learn battle flow and defense |
| 3 | Mystic Forest | Enchanted forest, glowing trees, lakes, shrines | Learn spells, traps, healing, and support |
| 4 | Elemental Realm | Floating islands, elemental temples, crystals | Learn elements, buffs, debuffs, and synergy |
| 5 | Final Frontier | Ancient castle, ruins, dimensional gate | Combine the game's systems |

## 3.3 Region 1 — BEGINNING LAND

**Theme:** A peaceful village, grasslands, small forests, rivers, and training fields.

**Story concept:** The player arrives at a village that serves as the starting point of the journey. Local fighters and travelers test new adventurers. The player learns how cards and basic battles work before traveling into more dangerous areas.

**Learning objectives:**
- Recognize cards and the battle field.
- Understand the basic card information.
- Summon a Level 15 character.
- Select a target.
- Attack.
- Understand character HP and player LP.
- Understand ending a turn.

**Initial boss roster — 9 characters:**

| Card ID | Character | Role / note |
|---|---|---|
| CHAEM-015 | CHAEM | Merchant |
| PK-015 | PK | Merchant |
| BAM-015 | BAM | Swordswoman |
| BOBO-015 | BOBO | Swordsman |
| MIKI-015 | MIKI | Fighter |
| PKXCY-015 | PKXCY | Fighter |
| THAI26-015 | THAI26 | Fighter |
| NORMAN-015 | NORMAN | Bear Warrior |
| 1GOKU-015 | GUIDETEN | Proposed main boss |

**Proposed Main Boss: GUIDETEN (1GOKU-015)**

Reason: its attack-related effect can provide a relatively direct first boss encounter. The actual AI and deck must be validated against the live card effect and existing bot capabilities.

## 3.4 Region 2 — BATTLE FRONTIER

**Theme:** Rocky valleys, fortresses, warrior training grounds, and battle arenas.

**Story concept:** The player enters a land of warriors and assassins. Opponents begin making more deliberate target choices. The player learns that winning is not only about attacking; it also requires protecting damaged characters and planning attacks.

**Learning objectives:**
- Understand the existing battle/turn flow.
- Understand counterattack and defensive interactions as implemented by the game.
- Manage character HP.
- Choose appropriate targets.
- Respond to opponents that gain attack power.
- Plan attacks in a useful order.

**Initial boss roster — 8 characters:**

| Card ID | Character | Role / note |
|---|---|---|
| BACKJI-015 | BACKJI | Assassin |
| BADGUY-015 | BADGUY | Proposed main boss |
| DNMAN-015 | DNMAN | Crusader |
| LINLADA-015 | LINLADA | Spearwoman |
| MELON-015 | MELON | Warrior |
| JAOJAY-015 | JAOJAY | Thief |
| GOD-WA-015 | GOD WA | Thief |
| WENDYWENDIE-015 | WENDYWENDIE | Thief |

**Proposed Main Boss: BADGUY (BADGUY-015)**

Reason: its conditional attack increase can teach the player to pay attention to damaged targets and attack order. Verify the exact effect trigger and avoid inventing behavior not supported by the card data.

## 3.5 Region 3 — MYSTIC FOREST

**Theme:** Enchanted forest, glowing trees, mystical lakes, healing shrines, and ancient nature magic.

**Story concept:** The player enters a forest filled with magical energy. Not every battle is decided by attack power. Some opponents heal or support their allies, so the player must learn to identify priority targets and use support cards effectively.

**Learning objectives:**
- Spell cards.
- Trap cards.
- Healing and recovery.
- Support abilities.
- Basic buffs and debuffs where relevant.
- Responding to support-focused opponents.

**Initial boss roster — 8 characters:**

| Card ID | Character | Role / note |
|---|---|---|
| BABY-015 | BABY | Acolyte |
| SATOSHI-015 | SATOSHI | Healer |
| LALAPING-015 | LALAPING | Proposed main boss |
| SMILE-015 | SMILE | Cleric |
| THAI32-015 | THAI32 | Paladin |
| ASUNA-015 | ASUNA | Healer Priestess |
| SKYMOON-015 | SKYMOON | Blacksmith |
| I-M-GRAPE-015 | I-M-GRAPE | Druid |

**Proposed Main Boss: LALAPING (LALAPING-015)**

Reason: a healing-focused encounter can teach target priority and the need to respond to an opponent's recovery strategy. Confirm the exact card effect before scripting the encounter.

## 3.6 Region 4 — ELEMENTAL REALM

**Theme:** Floating islands, elemental temples, crystals, and magical arenas.

**Story concept:** The player reaches a land where elemental powers clash. Opponents use different elements and card effects. The player must read card abilities, understand elemental advantages, and choose cards based on the situation.

**Learning objectives:**
- Element advantage and disadvantage using the game's existing rules.
- Card abilities and their triggers.
- Buffs and debuffs.
- Character teamwork.
- Introductory synergy.
- Hand and resource management.

**Initial boss roster — 9 characters:**

| Card ID | Character | Role / note |
|---|---|---|
| CUTIE-015 | CUTIE | Mage |
| PIKACHU-015 | RAT THUNDER | Storm-themed character |
| ZEESKY-015 | ZEESKY | Storm Priest |
| SKYRA-015 | SKYRA | Storm Mage |
| SOMYES-015 | SOMYES | Archer |
| MON-015 | MON | Proposed main boss |
| TEE-015 | TEE | Alchemist |
| THOMAS-015 | THOMAS | Rogue |
| BAMMIE-015 | BAMMIE | Swordswoman |

**Proposed Main Boss: MON (MON-015)**

Reason: its discard-and-draw effect can create a useful hand-management challenge. Verify that the existing AI can execute the effect correctly.

## 3.7 Region 5 — FINAL FRONTIER

**Theme:** Ancient castle, ruins, lost civilization, dimensional gate, and mysterious final territory.

**Story concept:** The player reaches the final region, where powerful fighters and specialists from across the world gather. The player must apply the systems learned throughout the journey and combine multiple mechanics in a single battle.

**Learning objectives:**
- Evolution.
- Fusion.
- Synergy.
- Combo planning.
- Combining multiple existing game systems.
- Longer-term planning.
- Managing hand and field resources.

**Initial boss roster — 8 characters:**

| Card ID | Character | Role / note |
|---|---|---|
| FOLLOW-YOU-015 | FOLLOW YOU | Proposed main boss |
| LEON-S-KENNEDY-015 | FEAW THE NECRO | Necromancer |
| OUFILLING-015 | OUFILLING | Necromancer |
| TAN-015 | TAN | Evolution support |
| POINT-015 | POINT | Voice Conjurer |
| LORDNAM-015 | LORDNAM | Ninja |
| LUCKY-015 | LUCKY | Ninja |
| NONG-TAENGMO-015 | NONG TAENGMO | Thief |

**Proposed Main Boss: FOLLOW YOU (FOLLOW-YOU-015)**

Reason: the card's draw-related ability can test resource awareness. Its name also connects to the broader VAreCrazy world. However, the Adventure narrative must remain independent from the existing Follow You Story and must not retell or overwrite that story.

---

# 4. Stage Map — 30 Main Stages

## 4.1 Standard region structure

Each region has six main stages.

| Stage position | Type | Purpose |
|---|---|---|
| 01 | Story / Tutorial | Introduce the region and a new mechanic |
| 02 | Practice | Let the player try the mechanic |
| 03 | Minion Battle | Fight a standard opponent |
| 04 | Challenge | Test understanding |
| 05 | Elite Battle | Fight an opponent with a more deliberate strategy |
| 06 | Main Boss | Face the region guardian |

Pacing principle:
- Stages 1–2 introduce and teach.
- Stages 3–4 let the player practice and demonstrate understanding.
- Stages 5–6 provide a more demanding challenge.

Not all six stages should feel like lessons. The campaign must retain a sense of adventure and variety.

## 4.2 Region 1 — BEGINNING LAND

| Stage | Name | Type | Player objective |
|---|---|---|---|
| 1-01 | Welcome to the World | Story / Tutorial | Recognize cards and the battle field |
| 1-02 | First Summon | Practice | Summon a character |
| 1-03 | First Strike | Minion | Perform an attack |
| 1-04 | Stay Alive | Challenge | Understand character HP and player LP |
| 1-05 | Warrior's Test | Elite | Fight an opponent with strong attack pressure |
| 1-06 | The First Guardian | Main Boss | Defeat GUIDETEN |

**Completion outcome:** The player can summon a card and perform a basic attack without step-by-step assistance.

## 4.3 Region 2 — BATTLE FRONTIER

| Stage | Name | Type | Player objective |
|---|---|---|---|
| 2-01 | The Rocky Pass | Story / Tutorial | Learn the existing counterattack interaction |
| 2-02 | Defensive Stance | Practice | Respond to an attack |
| 2-03 | Hunter's Path | Minion | Fight an opponent that makes target choices |
| 2-04 | The Wounded Warrior | Challenge | Manage damaged characters |
| 2-05 | Assassin's Trial | Elite | Respond to an opponent that increases attack |
| 2-06 | The Ruthless One | Main Boss | Defeat BADGUY |

**Completion outcome:** The player begins to understand defense, target selection, and attack order.

## 4.4 Region 3 — MYSTIC FOREST

| Stage | Name | Type | Player objective |
|---|---|---|---|
| 3-01 | The Whispering Woods | Story / Tutorial | Discover Spell cards |
| 3-02 | Magic Practice | Practice | Use a Spell card |
| 3-03 | Hidden Trap | Minion | Learn how Trap cards work |
| 3-04 | The Healing Grove | Challenge | Respond to healing |
| 3-05 | Guardian of Life | Elite | Deal with a support-focused opponent |
| 3-06 | The Forest Priest | Main Boss | Defeat LALAPING |

**Completion outcome:** The player can use support cards and understand the basic role of Spells and Traps.

## 4.5 Region 4 — ELEMENTAL REALM

| Stage | Name | Type | Player objective |
|---|---|---|---|
| 4-01 | The Elemental Gate | Story / Tutorial | Learn the existing element system |
| 4-02 | Elemental Trial | Practice | Use an elemental advantage |
| 4-03 | Power of Elements | Minion | Fight opponents with different elements |
| 4-04 | The Power Within | Challenge | Use buffs and respond to debuffs |
| 4-05 | Elemental Master | Elite | Respond to opponents with multiple abilities |
| 4-06 | The Master of Balance | Main Boss | Defeat MON |

**Completion outcome:** The player can read abilities and choose cards according to the situation.

## 4.6 Region 5 — FINAL FRONTIER

| Stage | Name | Type | Player objective |
|---|---|---|---|
| 5-01 | The Ancient Gate | Story / Tutorial | Review the core systems |
| 5-02 | Evolution Awakening | Practice | Try Evolution |
| 5-03 | Fusion Challenge | Minion | Try Fusion |
| 5-04 | The Synergy Trial | Challenge | Use Synergy and combo planning |
| 5-05 | The Final Preparation | Elite | Fight an opponent using multiple systems |
| 5-06 | The Last Guardian | Main Boss | Defeat FOLLOW YOU |

**Completion outcome:** The player can use the core game systems with increasing independence.

---

# 5. Boss System — Initial 42-Character Roster

## 5.1 Concept

The 42 Level 15 character cards in the current repository seed are the proposed initial Boss Collection roster. They are intended to appear as named opponents across the adventure.

Not every character must appear on the mandatory main path. Additional encounters can be placed in side routes, optional missions, and hidden conditions.

## 5.2 Proposed boss categories

The initial category concept is:

| Category | Proposed count | Encounter method |
|---|---:|---|
| Main Boss | 5 | One at the end of each region |
| Optional Boss | 32 | Side paths and optional missions |
| Hidden Boss | 5 | Special unlock conditions |
| **Total** | **42** | |

This is a category-level proposal, not a finalized mapping. Claude must not infer which exact characters are Optional or Hidden solely from this table. The exact assignment must be completed in the detailed Boss Blueprint.

## 5.3 Full initial card roster

The following IDs and names are the design reference list from the repository seed. Verify the latest branch, CMS, production status, and effects before use.

| # | Card ID | Character | Element |
|---:|---|---|---|
| 1 | 1GOKU-015 | GUIDETEN | Fire |
| 2 | BABY-015 | BABY | Holy |
| 3 | BACKJI-015 | BACKJI | Water |
| 4 | BADGUY-015 | BADGUY | Poison |
| 5 | BAM-015 | BAM | Fire |
| 6 | BAMMIE-015 | BAMMIE | Water |
| 7 | BOBO-015 | BOBO | Water |
| 8 | CHAEM-015 | CHAEM | Neutral |
| 9 | CUTIE-015 | CUTIE | Nature |
| 10 | DNMAN-015 | DNMAN | Lightning |
| 11 | FOLLOW-YOU-015 | FOLLOW YOU | Dark |
| 12 | GOD-WA-015 | GOD WA | Poison |
| 13 | I-M-GRAPE-015 | I-M-GRAPE | Fire |
| 14 | JAOJAY-015 | JAOJAY | Water |
| 15 | LALAPING-015 | LALAPING | Holy |
| 16 | LEON-S-KENNEDY-015 | FEAW THE NECRO | Dark |
| 17 | LINLADA-015 | LINLADA | Fire |
| 18 | LORDNAM-015 | LORDNAM | Dark |
| 19 | LUCKY-015 | LUCKY | Water |
| 20 | MELON-015 | MELON | Earth |
| 21 | MIKI-015 | MIKI | Physical |
| 22 | MON-015 | MON | Poison |
| 23 | NONG-TAENGMO-015 | NONG TAENGMO | Nature |
| 24 | NORMAN-015 | NORMAN | Physical |
| 25 | OUFILLING-015 | OUFILLING | Dark |
| 26 | PIKACHU-015 | RAT THUNDER | Lightning |
| 27 | PK-015 | PK | Neutral |
| 28 | PKXCY-015 | PKXCY | Physical |
| 29 | SATOSHI-015 | SATOSHI | Holy |
| 30 | SKYMOON-015 | SKYMOON | Nature |
| 31 | SMILE-015 | SMILE | Water |
| 32 | SOMYES-015 | SOMYES | Lightning |
| 33 | TAN-015 | TAN | Water |
| 34 | TEE-015 | TEE | Poison |
| 35 | THAI26-015 | THAI26 | Physical |
| 36 | THAI32-015 | THAI32 | Holy |
| 37 | THOMAS-015 | THOMAS | Fire |
| 38 | WENDYWENDIE-015 | WENDYWENDIE | Poison |
| 39 | ZEESKY-015 | ZEESKY | Lightning |
| 40 | POINT-015 | POINT | Dark |
| 41 | ASUNA-015 | ASUNA | Holy |
| 42 | SKYRA-015 | SKYRA | Lightning |

## 5.4 Proposed main bosses

| Region | Main Boss | Card ID |
|---|---|---|
| Beginning Land | GUIDETEN | 1GOKU-015 |
| Battle Frontier | BADGUY | BADGUY-015 |
| Mystic Forest | LALAPING | LALAPING-015 |
| Elemental Realm | MON | MON-015 |
| Final Frontier | FOLLOW YOU | FOLLOW-YOU-015 |

These are proposed narrative and teaching choices. Confirm that each card's current effect and AI behavior make it suitable for the intended encounter.

## 5.5 Optional and hidden boss unlock ideas

Potential unlock conditions include:
- Defeat the region's main boss.
- Complete a challenge without losing.
- Successfully use a Spell under a defined condition.
- Win using a direct attack.
- Discover a hidden route.
- Complete a guide-specific mission.
- Defeat an opponent using a special but rules-compliant condition.

All conditions must be based on events the current engine can reliably detect. Do not invent new battle rules to support an unlock condition.

## 5.6 Boss Blueprint requirements

Every boss must eventually have a detailed specification:

1. Card ID.
2. Character name.
3. Region.
4. Boss category.
5. Stage location.
6. Difficulty.
7. Deck composition.
8. AI strategy.
9. Key card or signature strategy.
10. Player knowledge expected.
11. Victory condition.
12. Defeat feedback.
13. Unlock condition.
14. Reward.
15. Replay condition.

### Difficulty design constraints

Do not change card HP or ATK to make a boss harder.

Difficulty should be tuned through existing supported systems, such as:
- Deck composition.
- Card selection.
- Existing bot decision-making.
- Target selection.
- Order of actions.
- Use of existing card effects.

Any proposed change to battle rules, card data, AI architecture, or server behavior must be separately reviewed and approved.

---

# 6. Guide Characters — TOON, NU, ADD, BALL

## 6.1 Concept

The player chooses one of four guides before or at the beginning of the adventure:

- Toon
- Nu
- Add
- Ball

The selected guide accompanies the player, comments on events, and explains mechanics. The current design assumption is that guide choice changes dialogue and presentation only. It must not grant combat bonuses, change card statistics, or create unequal rewards.

## 6.2 Guide roles

| Guide | Role | Personality | Teaching style |
|---|---|---|---|
| Toon | Leader | Confident, decisive | Strategy and direction |
| Nu | Analyst | Smart, observant | Card effects and details |
| Add | Fighter | Energetic, aggressive | Encourages experimentation and combat |
| Ball | Strategist | Calm, analytical | Explains tactical situations |

## 6.3 Sample guide dialogue

When the player is about to summon a card:

**Toon:** "เอาล่ะ! เรียกนักรบของนายออกมาได้เลย!"

**Nu:** "ลองดูข้อมูลการ์ดก่อนนะ แล้วค่อยตัดสินใจ"

**Add:** "เรียกมาเลย! ฉันอยากเห็นแล้วว่าจะสู้ได้แค่ไหน!"

**Ball:** "การ์ดใบนี้เหมาะกับสถานการณ์ตอนนี้ ลองเรียกดู"

## 6.4 Dialogue rules

- Default to one or two short dialogue bubbles per event.
- Do not force players to read long explanations.
- Provide a clear continue or skip action.
- Optional expanded explanations may be available when useful.
- Keep each guide's personality consistent.
- Avoid repeating the same dialogue on every replay.
- Do not interrupt important battle interactions.
- Dialogue must not misrepresent the actual game rules.

---

# 7. Progressive Tutorial System

## 7.1 Learning sequence

The player learns systems gradually:

| Region | Systems introduced |
|---|---|
| Region 1 | Cards, Summon, Attack, HP, LP |
| Region 2 | Turn flow, counterattack, defense |
| Region 3 | Spell, Trap, healing, support |
| Region 4 | Elements, buffs, debuffs, synergy |
| Region 5 | Evolution, Fusion, combo planning |

The sequence is a design proposal. Claude must verify that each mechanic is available and behaves as described in the current implementation.

## 7.2 Learn by doing

Example: teaching the player to summon a card.

1. The guide displays a short contextual message.
2. The relevant UI area is highlighted.
3. The player selects a card.
4. The player summons the card.
5. The game displays the result.
6. The player gets a chance to use the card in the battle.

Avoid showing a long explanation and requiring the player to click through multiple text screens.

## 7.3 Tutorial interaction requirements

- Highlight only the UI element relevant to the current action.
- Lock only inputs that would interfere with the current tutorial step.
- Give contextual guidance.
- Provide a Skip option.
- Allow replaying completed tutorials.
- Give short corrective guidance when the player makes a mistake.
- Do not punish experimentation during the learning process.
- Do not trap the player in a tutorial state.

## 7.4 Tutorial progress

Track, using the existing progress architecture where possible:
- Which tutorials are completed.
- Which step the player is currently on.
- Whether the player skipped a tutorial.
- Whether the player replayed a tutorial.

Use this data to identify confusing or difficult learning steps.

---

# 8. Boss Collection

## 8.1 Concept

Boss Collection records the characters the player has discovered and defeated.

It provides a long-term collection goal and shows progress across the five regions.

## 8.2 Required information

- Number of bosses defeated.
- Total number of available bosses.
- Character artwork.
- Character information.
- Region where the boss appears.
- Battle history where supported.
- Collection rewards.
- Status: Locked / Discovered / Defeated.

## 8.3 Example

**BOSS COLLECTION**

**12 / 42 DEFEATED**

The collection displays all initial bosses grouped by region. Undiscovered characters may appear as silhouettes or hidden entries to encourage exploration.

## 8.4 Future expansion

Do not hardcode the collection limit to 42. The initial roster has 42 characters, but future Level 15 cards or additional boss characters should be supportable without redesigning the collection system.

---

# 9. Progression and Rewards

## 9.1 Progression goals

Every completed stage should provide at least one meaningful form of progress:
- Unlock the next stage.
- Unlock a new region.
- Unlock or discover a boss.
- Advance Boss Collection.
- Earn a reward.
- Unlock character information.
- Unlock an optional mission.

## 9.2 Reward suggestions

Potential rewards:
- Point.
- Badges.
- Achievements.
- Cosmetic rewards.
- Boss Collection progress.
- Adventure completion rewards.

These are proposals, not approval to change the game's economy. Before implementation, inspect the existing reward and economy systems. Avoid creating an unlimited Point farming path or an unfair PvP advantage.

## 9.3 Replay rules

Players should be able to replay stages, subject to explicit reward rules.

Potential rules:
- First-clear rewards may differ from replay rewards.
- Replays must not create unlimited Point farming.
- Reward eligibility must be explicit and server-validated.
- Replays must not destabilize the existing economy.

---

# 10. Adventure UX/UI Structure

## 10.1 Adventure Hub

The main entry point for Adventure Mode.

Suggested contents:
- Adventure Mode title.
- Selected guide.
- Adventure progress.
- Continue Adventure button.
- World Map button.
- Boss Collection button.
- Missions button.
- Rewards button.

## 10.2 World Map

Display all five regions.

Each region should show:
- Region name.
- Background artwork.
- Progress.
- Completed stage count.
- Defeated boss count.
- Locked / Unlocked / Completed state.

Locked regions should still communicate that content exists ahead.

## 10.3 Stage Detail

When a player selects a stage, show:
- Stage name.
- Artwork.
- Short description.
- Objective.
- Stage type.
- Opponent.
- Reward.
- Start Battle button.
- Completion status.

## 10.4 Boss Encounter

Before a boss battle, show:
- Character artwork.
- Name.
- Title or role.
- Region.
- Short introduction.
- Start Battle button.

Do not reveal every detail of the boss's strategy before the encounter.

## 10.5 Boss Collection

Display the initial 42 characters grouped by region and discovery status. The implementation must support future additions.

## 10.6 Responsive requirements

Support:
- Desktop.
- Tablet.
- Mobile portrait.
- Mobile landscape.

Test actual responsive behavior, not just a desktop screenshot.

---

# 11. Technical Constraints and Development Rules

## 11.1 Non-negotiable restrictions

1. Do not create a new Battle Engine.
2. Do not change existing battle rules.
3. Do not change card HP.
4. Do not change card ATK.
5. Do not modify database schema without explicit approval.
6. Do not modify APIs without explicit approval.
7. Do not alter PvP behavior.
8. Do not disrupt existing Story Mode.
9. Do not change the existing economy without explicit approval.
10. Do not deploy without an explicit instruction from the Project Owner.

## 11.2 Reuse existing systems

Audit and reuse existing implementations wherever possible:
- Battle Engine.
- Bot AI.
- Deck System.
- Card Database.
- Card Effects.
- Evolution.
- Fusion.
- Synergy.
- Story Hub.
- Progression.
- Reward System.
- Player Profile.
- Save Progress.

Do not create duplicate systems without a documented reason.

## 11.3 Progress data requirements

Adventure Mode conceptually needs to manage:
- Selected Guide.
- Current Region.
- Current Stage.
- Completed Stages.
- Discovered Bosses.
- Defeated Bosses.
- Tutorial Progress.
- Claimed Rewards.
- Adventure Achievements.

This is a product-level data requirement, not an instruction to create new database tables immediately.

Claude must inspect existing tables, APIs, and progress mechanisms first. If a schema or API change is required, document the reason, migration plan, risks, and rollback approach, then wait for approval.

## 11.4 Server authority and security

Battle results, stage completion, boss defeat, progression unlocks, and reward claims must be validated using the existing server-authoritative architecture.

Do not trust client-submitted completion or reward claims without server-side validation.

Do not create a path where a client can simply report that a boss was defeated and receive rewards without a validated battle result.

---

# 12. Testing and Quality Requirements

## 12.1 Functional tests

Test:
- Adventure Mode can be opened.
- A guide can be selected.
- World Map opens.
- Stages unlock according to requirements.
- Battles can start.
- Battle results are recorded correctly.
- Progress is saved correctly.
- Bosses unlock correctly.
- Boss Collection updates correctly.
- Rewards are granted correctly.
- Replay works according to its rules.

## 12.2 Battle tests

Test:
- AI selects cards correctly.
- AI summons correctly.
- AI selects valid and sensible targets.
- AI uses existing abilities correctly.
- AI does not become stuck.
- Existing battle rules remain unchanged.
- PvP behavior is unaffected.

## 12.3 Beginner playtest

Before full release, test with **5–8 first-time players**.

Test procedure:
- Do not teach the players in advance.
- Ask them to start Adventure Mode.
- Observe whether they understand the guidance.
- Observe where they become stuck.
- Observe whether they can continue without help.
- Ask whether they want to play the next stage.

Issue thresholds:
- If at least two players get stuck on the same screen, treat it as a UX issue requiring investigation.
- If one player is completely blocked and cannot continue, treat it as a blocker.

## 12.4 Analytics

Potential events:
- Adventure Started.
- Adventure Completed.
- Stage Started.
- Stage Completed.
- Stage Failed.
- Stage Retry.
- Tutorial Skipped.
- Tutorial Completed.
- Boss Discovered.
- Boss Defeated.
- Region Unlocked.
- Adventure Abandoned.

Use these to understand:
- Whether players start Adventure Mode.
- Where players leave.
- Which stages are too difficult.
- Which tutorials cause confusion.
- Whether players want to continue.

Inspect existing analytics first. Do not create duplicate tracking infrastructure without need and approval.

---

# 13. Development Roadmap

Do not implement all five regions at once. Validate a small, playable slice first.

## Phase 1 — Design and Technical Audit

Tasks:
- Audit Story Hub and feature flags.
- Audit Battle Engine.
- Audit Bot AI.
- Audit progression and save systems.
- Audit card data.
- Audit production status for all 42 candidate cards.
- Audit reward and economy systems.
- Audit existing UX/UI patterns.

Deliverable: Technical Audit and Implementation Plan.

## Phase 2 — Region 1 MVP

Build only Beginning Land as the first playable prototype.

Scope:
- Adventure Hub.
- Guide Selection.
- Initial World Map.
- Region 1.
- Stages 1-01 through 1-06.
- GUIDETEN main boss encounter.
- Tutorial flow.
- Basic progression.
- Basic Boss Collection.

Then run the beginner playtest.

**Do not expand to Regions 2–5 until the MVP has been evaluated.**

## Phase 3 — Full Adventure Expansion

After MVP validation:
- Add Region 2.
- Add Region 3.
- Add Region 4.
- Add Region 5.
- Add the remaining bosses.
- Add optional bosses.
- Add hidden bosses.
- Add special missions.
- Expand Boss Collection.

## Phase 4 — Polish and Release

Tasks:
- Refine UX/UI.
- Refine dialogue.
- Tune difficulty.
- Test desktop.
- Test mobile.
- Test persistence.
- Test rewards.
- Review security.
- Run regression tests.
- Prepare a release checklist.

Deployment requires explicit Project Owner approval.

---

# 14. Proposed Decisions and Approval Status

| Topic | Current direction | Status |
|---|---|---|
| Mode name | The Lost World | Proposed |
| Number of regions | 5 | Proposed |
| Main stages | 30 | Proposed |
| Stages per region | 6 | Proposed |
| Initial boss roster | 42 | Based on repository seed; validate |
| Main bosses | 5 | Proposed |
| Optional bosses | 32 | Proposed category count; mapping not finalized |
| Hidden bosses | 5 | Proposed category count; mapping not finalized |
| Guides | Toon, Nu, Add, Ball | Proposed |
| Guide combat bonus | None | Proposed |
| Boss Collection | Yes | Proposed |
| Stage replay | Yes | Proposed |
| Progressive tutorial | Yes | Proposed |
| Region 1 MVP | 6 stages | Proposed |
| Reuse existing Battle Engine | Required | Constraint |
| Do not change HP / ATK | Required | Constraint |
| Do not affect PvP | Required | Constraint |
| Do not affect existing Story | Required | Constraint |
| No deployment without approval | Required | Constraint |

---

# 15. Data Validation Notes

The repository seed previously inspected contained 42 Level 15 records in:

`db/seed/toon-cards.json`

However, the production snapshot previously inspected at:

`card-data-export/production-snapshot/production-card-status.json`

was dated **19 November 2026** and is not a reliable representation of the current production publishing state.

Therefore, do not assume that all 42 cards are currently published or available in production.

Before implementation, Claude must:
1. Inspect the latest `main` branch.
2. Recount all Level 15 character cards from the current source of truth.
3. Verify all Card IDs.
4. Check Draft / Published / In Review status in the current CMS.
5. Confirm each card effect is valid and active.
6. Confirm the bot can use each required effect.
7. Check for duplicate or inconsistent card data.
8. Confirm each card can be used in Adventure battles under the existing architecture.

If seed, CMS, and production data disagree, report the mismatch before proceeding.

Do not modify card data just to make it fit Adventure Mode.

---

# 16. Required Follow-up Design Deliverables

The current document establishes the overall direction. Three detailed deliverables remain before full implementation.

## A. Stage Blueprint

Complete specifications for all 30 stages.

Each stage should include:
1. Stage ID.
2. Stage name.
3. Region.
4. Story introduction.
5. Guide dialogue.
6. Tutorial objective.
7. Enemy deck.
8. Enemy AI strategy.
9. Player objective.
10. Victory condition.
11. Defeat feedback.
12. Reward.
13. Unlock condition.
14. Replay condition.
15. Required existing game systems.

## B. Boss Blueprint

Complete specifications for all 42 bosses.

Each boss should include:
1. Card ID.
2. Character name.
3. Region.
4. Boss category.
5. Stage location.
6. Difficulty.
7. Deck composition.
8. AI strategy.
9. Key card strategy.
10. Expected player knowledge.
11. Victory condition.
12. Defeat feedback.
13. Unlock condition.
14. Reward.
15. Replay condition.

## C. Adventure UX/UI Specification

Detailed design for:
1. Adventure Hub.
2. Guide Selection.
3. World Map.
4. Region Detail.
5. Stage Detail.
6. Stage Introduction.
7. Boss Encounter.
8. Battle Result.
9. Boss Collection.
10. Adventure Rewards.
11. Adventure Progress.
12. Mobile layouts.

---

# 17. Instructions to Claude

Claude,

You are receiving the design direction and requirements for VAreCrazy Card Battles Adventure Mode.

Your first task is **not to start coding**. First audit the existing repository and determine what can be reused, what is missing, and what risks exist.

## Step 1 — Audit

Inspect the repository and relevant systems:
- Story Hub and existing Story Mode.
- Battle Engine.
- Bot AI.
- Card data and CMS.
- Progression and persistence.
- Rewards and economy.
- Existing analytics.
- Existing UI patterns and responsive behavior.

## Step 2 — Feasibility

For each proposed feature, explain:
- Whether the existing system supports it.
- Which existing files and systems are involved.
- What limitations exist.
- Whether any database, API, or engine changes appear necessary.

## Step 3 — Technical Plan

Provide:
- Proposed architecture.
- Files likely to be added or modified.
- Existing systems to reuse.
- Data and persistence plan.
- Security considerations.
- Testing plan.
- Risks and dependencies.
- A phased implementation plan beginning with Region 1 MVP.

## Step 4 — Report

Return the audit and implementation plan to the Project Owner for review.

**Do not begin implementation until the Project Owner explicitly approves the plan.**

### Strict restrictions

- Do not change card HP or ATK.
- Do not change existing game rules.
- Do not create a new Battle Engine.
- Do not change DB or API without approval.
- Do not affect PvP.
- Do not affect existing Follow You Story.
- Do not modify the economy without approval.
- Do not deploy without an explicit instruction.
- Do not duplicate existing systems unnecessarily.
- Do not assume all 42 candidate cards are published.
- Do not silently resolve data mismatches; report them.

---

# 18. Project Owner's Vision

Adventure Mode must not be merely a mode that lines up 42 cards for the player to fight.

The goal is to create a journey in which players feel:

- I am traveling to a new place.
- I am meeting new characters.
- I am discovering something new.
- I am learning how to play.
- I want to defeat the next boss.
- I want to find the bosses I have not encountered.
- I want to continue after completing this stage.

The most important principle is that players must not feel as if they are being forced to study.

They should feel that they are playing an adventure game and naturally learning the card battle system along the way.

**Adventure Mode must help a player who has never played a card game become confident enough to enter the real VAreCrazy Card Battles experience.**

That is the primary goal of this project.

---

## End of Document

**Document owner:** Toon  
**Design direction:** Ball  
**Implementation owner:** Claude  
**Final approval authority:** Project Owner
