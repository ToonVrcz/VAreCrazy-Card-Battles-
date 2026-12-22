# Card Text Clarity Audit and Revision

Date: 2026-12-22  
Repository: `ToonVrcz/VAreCrazy-Card-Battles-`  
Scope: all 235 cards in the current production inventory.

## Result

- Reviewed 235 cards: 68 characters, 87 spells, 74 traps, 1 Evolution card, and 5 Fusion cards.
- Rewrote 165 card `rules_text` values.
- Rewrote 102 `card_effects.description` values: 76 character-effect descriptions and 26 non-character effect descriptions.
- Standardized all 141 support-driven spell/trap cards from their existing `support` definitions.
- Added TRP-057 through TRP-060 to the counter-trap JSON seed.
- Regenerated optional E2E SQL snapshots from canonical JSON; the optional pack now covers all 141 support/draw cards.

## What changed

1. **Stat wording:** additive buffs say “เพิ่ม ATK/DEF”; stat floors say “ปรับ ATK/DEF … ให้เป็นอย่างน้อย”; durations are explicit.
2. **Targets:** selected targets are named as selected; automatic trap targets are described as the allied character with the lowest remaining HP ratio, matching the engine's `hp / maxHp` selection. Effects on the attacker now name the attacker.
3. **Linked characters:** requirements refer to the character line on the field, not only the Lv.15 base card. This matches the engine's chain check for evolved and Fusion forms.
4. **Hand and graveyard:** normal draws state that cards drawn while the hand is full go to the graveyard. Discard-to-draw skills are worded separately because discarding first creates a hand slot. Return, revival, and search outcomes explain full-hand behavior. The one-card revival effects (SPL-080 and TRP-070) now say the player chooses a Lv.15 character from the graveyard; they do not incorrectly claim the newest card is always selected.
5. **Specific rules:** SPL-007 states both swapped characters cannot attack that turn; SPL-009 states poison damage and duration; SPL-018 applies both stat floors to the same selected ally; TRP-005 explains cancellation and that sacrifices are not consumed; TRP-046/TRP-048/TRP-073 explain automatic target selection; TRP-050/TRP-051 identify the allied attacker; Fusion cards state their exact pair, fixed main/secondary character, percentages and bonuses; EVO-001 states sacrifice counts.

## Engine/text discrepancy

The old SPL-001 effect description claimed its 20 damage used the elemental multiplier. The current engine applies flat 20 damage and does not call the elemental multiplier. Text now matches the current engine. No gameplay code was changed. If elemental multiplication is intended, that needs a separate owner-approved mechanics change.

## Safety and migration

- Only `cards.rules_text` and `card_effects.description` are updated.
- HP, ATK, DEF, LP, support JSON, effect triggers, targets, costs, durations, Fusion percentages, schema, and game logic are unchanged.
- Migration 101 stores exact old/new text pairs in `card_text_clarity_backup_101`; each update is guarded by the old text value.
- Down migration restores only rows still containing the new text, so later CMS edits are not overwritten.
- Migration 101 is in this branch and has **not** been applied to production.

## Verification

- Added `tests/card-text-clarity.test.ts`.
- Added `scripts/gen-card-seed-sql.ts` to regenerate optional E2E SQL snapshots from canonical JSON.
- Full test suite and live-device testing remain required before merge/deployment.
