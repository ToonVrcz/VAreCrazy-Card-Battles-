# Character Pack & Story Roadmap

> **Status:** Planning only — not approved for implementation yet  
> **Owner:** Project Owner (Toon)  
> **Last updated:** 2026-12-22  
> **Scope:** Long-term roadmap for expanding Character Packs and character-focused Story content in VAreCrazy Card Battles.

## 1. Purpose

This document records the agreed long-term direction for expanding Character Packs and Story content.

The work must be prioritized by each character line's **highest evolution level**, not by character name, card ID, or the order in which records appear in the database.

The goal is to give the most developed character lines priority, while ensuring that each character's Pack and Story experience grow together.

## 2. Core Planning Rules

1. Prioritize character lines by their highest available evolution level: **Lv.70 → Lv.40 → Lv.15**.
2. Develop the **Character Pack and Story for the same character line together**. Do not complete Packs for one group while leaving their corresponding Stories for a separate, unrelated phase.
3. Treat evolution cards as part of their existing character line. For example, FOLLOW YOU Lv.15, Lv.40, and Lv.70 are one character line, not three separate characters.
4. This roadmap is a planning reference only. It does not authorize implementation, code changes, economy changes, content releases, or database changes.
5. The Project Owner must explicitly approve the start and scope of each implementation phase.

## 3. Phase Roadmap

### Phase 1 — Character lines with Lv.70

Complete these character lines first because they have the highest evolution progression currently identified.

| Character line | Current planning status | Priority |
|---|---|---:|
| FOLLOW YOU | Existing Character Pack; Story/Pack expansion should be reviewed as one combined experience | 1 |
| LALAPING | Pack and Story are planned; not yet confirmed as complete | 2 |

**Phase 1 completion intent**
- Review the existing FOLLOW YOU Pack and its relationship to the Story experience.
- Plan and build the LALAPING Pack and Story together.
- Keep each character line's identity, card progression, Pack contents, and Story presentation consistent.

### Phase 2 — Character lines with Lv.40 but no Lv.70

After Phase 1, work on the following character lines:

| Character line | Priority |
|---|---:|
| 1GOKU | 1 |
| BADGUY | 2 |
| NORMAN | 3 |
| SATOSHI | 4 |
| TEE | 5 |

For every line, its Character Pack and Story must be planned and delivered together.

### Phase 3 — Character lines with Lv.15 only

After Phases 1 and 2, expand to the remaining character lines whose highest evolution level is Lv.15.

The current data review identified **58 unique Lv.15 character lines** in total. With the two Lv.70 lines and five additional Lv.40-only lines listed above, the preliminary Phase 3 planning count is **51 lines**.

This is a planning estimate, not a locked production roster. Before Phase 3 begins, re-check the current production data and Pack availability to confirm the exact list and count. Do not create a roster from assumptions or count evolution records as separate characters.

## 4. Required Deliverables Per Character Line

Each character line should be treated as one combined content package.

Expected planning and production areas:

- **Character Pack:** Pack identity, contents, reward/economy configuration, and acquisition details.
- **Story content:** Character-focused narrative, progression, encounters, and any related story assets.
- **Consistency:** Pack contents and Story content must reflect the same character identity, theme, and evolution progression.
- **Validation:** Confirm that the character line and its evolution cards are correctly grouped, and that the Pack does not duplicate or misidentify cards from another line.

Exact Pack contents, pricing, rewards, story length, and implementation details must be designed and approved separately. This roadmap does not define or authorize those values.

## 5. Completion Criteria

A character line may be considered complete only after:

- Its Character Pack has been designed, implemented, and verified.
- Its corresponding Story content has been designed, implemented, and verified.
- Pack and Story use the correct character line and evolution records.
- Relevant gameplay, economy, and content tests pass.
- The Project Owner reviews and approves the completed character line.

A Pack without its corresponding Story, or a Story without its corresponding Pack, does **not** complete the roadmap item.

## 6. Out of Scope / Restrictions

Unless separately approved by the Project Owner, this roadmap does not authorize:

- Starting implementation immediately.
- Changing existing game rules or the game engine.
- Changing HP or ATK values.
- Changing DEF, effects, rewards, prices, drop rates, or economy configuration.
- Making database, API, or production changes.
- Releasing new Packs or Story content.
- Reordering the phases based only on convenience or implementation effort.

All existing project constraints and server-authoritative behavior must remain intact.

## 7. Current Decision

The Project Owner has agreed to the following direction:

- Use the highest evolution level to determine priority.
- Complete the Lv.70 character lines first, followed by Lv.40-only lines, then Lv.15-only lines.
- Develop each character's Pack and Story together.
- Keep this as a long-term plan for now. **No implementation work should begin until the Project Owner explicitly requests it.**

## 8. Source Data and Verification Note

The preliminary grouping in this document is based on the repository data review of:

- `db/seed/toon-cards.json`
- `card-data-export/EXPORT_REPORT.md`
- `src/server/economy.ts`
- Existing FOLLOW YOU Pack tests

The repository review identified FOLLOW YOU as the currently configured Character Pack in the economy configuration at the time of review. Re-check the current production configuration and card export before starting any phase, because the repository may change after this document is written.

**Important:** The counts in this document describe character lines, not the number of individual card records. Evolution forms belonging to one character must be grouped into one line.
