# VAreCrazy Card Battle — Visual Reference & Implementation Guide
Date: 2026-11-30
Owner: Project Owner
UX/UI direction: ChatGPT (Ball)
Implementation: Claude
Status: OWNER REVIEW REQUIRED — visual direction only

## 1. Purpose
This document is the implementation companion to `VARECRAZY_FULL_SITE_REDESIGN_HANDOFF_2026-11-30.md`.
The owner supplied four character model sheets (Toon, Ball, Nu, Add), a VAreCrazy Channel emblem/card-back reference, and a Battle Arena reference. The owner also approved the general direction of the generated Lobby concept and requested the other player-facing pages to follow the same visual family.

**Important asset handling note:** use the original owner-supplied character sheets and visual references as source-of-truth assets when they are available in the repository/workspace. Do not redraw, reinterpret, swap, or invent character identity details. The generated UI concept images are mood/layout references, not final UI assets. Any sample numbers/text in them are placeholders, never real game data.

## 2. Approved visual identity
- Core style: Fantasy Adventure × Premium TCG, with a purple/black/gold fantasy world and controlled neon accents.
- Brand accent colors: purple/violet for magic and primary interactive focus; gold for premium framing and high-priority actions; near-black for contrast.
- Character accent colors must remain distinct:
  - Toon: dark red / crimson, red hair, black streetwear with red details. **Main focal character; visually most prominent.**
  - Ball: black / white with restrained red accents; black hair, glasses, black hoodie and signature X-eye mascot/plush motif.
  - Nu: black / violet; purple hair, glasses and purple streetwear accents.
  - Add: black / yellow-gold; blond hair, facial hair and yellow/gold streetwear accents.
- Keep each character's silhouette, hair, glasses, accessories, clothing graphics and color identity faithful to their supplied model sheet.
- Toon must receive the strongest visual emphasis in the Lobby and any group composition. Ball, Nu and Add are supporting NPCs.
- The four characters are **NPCs / world companions / presenters**, not player avatars, battle units, card effects, or substitutes for the opponent.
- Do not invent dialogue, personality animations, lore, or character interactions beyond supplied references and explicit owner approval.

## 3. Character placement and presentation
### Lobby
- Toon is the central and largest character, foreground focal point.
- Ball, Nu and Add are arranged behind or beside Toon as supporting NPC companions.
- Keep faces and signature details visible at normal desktop viewport scale.
- Do not let NPC art cover Play, navigation, deck, event or player information controls.
- On mobile, simplify to Toon as the primary character and show supporting NPCs in a compact group/rotation or secondary panel; do not shrink all four until they become unreadable.

### Other pages
- Use one relevant NPC as a page guide/host in a side panel or header illustration, not as a mandatory large background on every page.
- Rotate supporting NPC presence naturally across pages while preserving Toon as the leading brand character where a group is shown.
- Avoid repeated oversized character portraits that compete with card artwork and data.

## 4. Global layout and UI rules
- Desktop-first composition, with intentional tablet/mobile rearrangement.
- Persistent navigation to Lobby, Collection, Deck, Shop, Ranking, History and Profile; use verified existing routes only.
- Use readable typography, strong hierarchy, consistent spacing, clear focus/hover/selected/disabled states.
- Purple/gold ornament should frame important areas, not overwhelm the screen.
- Card artwork remains the main focus on card-related pages.
- Do not make every page a wall of identical dashboard tiles.
- Keep panels visually distinct from busy background art; ensure contrast and readable labels.
- All motion is cosmetic, optional/reduced-motion compatible, and must never delay an action.

## 5. Page-by-page implementation requirements

### 5.1 Lobby — first implementation and owner review gate
Goal: a welcoming fantasy hub that makes the next action obvious.
Required hierarchy:
1. World/hero scene with Toon as dominant focal NPC; Ball, Nu and Add supporting behind/alongside.
2. Player identity summary using actual supported profile data.
3. Primary Play/Battle action linked only to the existing verified play flow.
4. Selected deck preview and Deck Builder shortcut using real deck/card data.
5. Events/news/announcements only if backed by existing source data.
6. Compact daily tasks/activity/ranking summary only if implemented and data-backed.
7. Shortcuts to Collection, Deck, Shop, Ranking, History and Profile.
No fake matchmaking, fabricated events, invented rewards, or placeholder currency presented as real.

### 5.2 Collection
- Premium card gallery; card art large enough to inspect.
- Existing card-type filters, search, sorting and pagination only where supported.
- Clear selected/owned/locked states only when the existing data model supports them.
- Card detail view should expose existing fields without altering card definitions.
- Nu may appear as a collection guide in a small supporting illustration; card art remains dominant.

### 5.3 Deck Builder
- Clear deck identity, card count, deck list and available-card pool.
- Use existing validation and deck-size rules unchanged.
- Show invalid/valid states from existing engine responses; do not duplicate or reimplement game rules in UI.
- Provide readable card previews and filters based on existing fields.
- Ball may appear as a compact guide/mascot; do not obstruct card selection.

### 5.4 Shop
- Marketplace presentation with item artwork, existing item descriptions, existing price/currency and purchase confirmation states.
- Do not invent products, prices, currencies, discounts, purchase behavior or real-money purchases.
- Add may be used as a shopkeeper/presenter NPC, secondary to the merchandise.

### 5.5 Ranking
- Hall-of-Legends presentation with clear rank, player identity and the existing ranking metric.
- Highlight leading rows without reducing list readability.
- Season/time filters only if supported by the current backend.
- Never fabricate player names, rank points, season rules or rewards.
- Toon may be used as the page host, but must not be falsely shown as a real rank holder unless the data says so.

### 5.6 History
- Battle chronicle with result, opponent, date/time, mode and deck where available.
- Use actual history records; clear empty/loading/error states.
- Match detail/replay only if the current system already supports it.
- Ball or Nu may appear as a subtle guide; match records remain the main content.

### 5.7 Profile
- Player identity and supported avatar/name/level/EXP/statistics/achievements.
- Never hardcode sample values from concept images.
- Allow only existing profile editing actions.
- Toon can appear as a brand/NPC illustration, but must not replace the logged-in player's actual identity.

### 5.8 Battle Arena
- Must follow the separate approved Hybrid 3D Arena spec and prototype.
- 3D arena/environment/spectator balcony; functional cards and HUD remain HTML/CSS/DOM.
- Toon, Ball, Nu and Add are seated spectators/NPCs behind or above the field, not combat units.
- Preserve exactly 7 character slots and 5 back-row slots per player.
- Preserve hidden-information rules and all existing game rules/stats.
- The existing Hybrid 3D prototype remains isolated until separately approved for production integration.

## 6. Technical and data boundaries
Claude must inspect the current stack, routes, assets and API/data contracts before implementation.
- Reuse existing stack; no new framework/renderer without owner approval.
- Three.js is permitted only in the already-approved isolated Hybrid 3D Arena prototype.
- No changes to engine, server orchestration, rules, HP/ATK/DEF, card data/effects, deck rules, matchmaking, rewards/economy, APIs, database, authentication, Supabase policies, CMS or security behavior.
- Do not expose opponent hand/deck/face-down traps.
- Do not fabricate live player stats, currency, events, rankings, match history, missions or rewards.
- Missing backend data must be documented and represented as a truthful empty/unavailable state.
- No production deployment, merge to main, or Arena integration without explicit owner approval.

## 7. Required workflow
1. Audit main and active branches/PRs; map current routes, components, assets and data sources.
2. Report existing functionality, missing data/assets, route conflicts and implementation risks.
3. Establish shared tokens/components.
4. Implement Lobby only.
5. Provide preview/screenshots for desktop, tablet and mobile plus QA/test notes.
6. Stop and wait for owner review.
7. Only after Lobby approval, proceed page-by-page in this order: Collection, Deck Builder, Profile, Shop, Ranking, History, then Arena visual alignment under its separate approval.
8. Keep work on a dedicated branch and Draft PR. Never merge/deploy without approval.

## 8. Acceptance checklist
- [ ] Toon is unmistakably the primary NPC and largest focal character in Lobby.
- [ ] Ball, Nu and Add are recognizable supporting NPCs matching their character sheets.
- [ ] NPCs do not replace the logged-in player identity or become battle units.
- [ ] Lobby first viewport clearly presents world, player identity and Play action.
- [ ] Deck preview and navigation use verified existing routes/data.
- [ ] Other six pages follow the same visual identity but retain page-specific layouts.
- [ ] All real values come from existing data; no sample concept values leak into production UI.
- [ ] Desktop/tablet/mobile layouts, reduced motion, keyboard focus and contrast are checked.
- [ ] Tests and browser/device coverage are reported honestly.
- [ ] Owner reviews Lobby before work expands to the remaining pages.

## 9. Reference image inventory
The following owner-provided/generated visual references are intended to be stored under `docs/ux-ui/assets/` and embedded below once binary assets are committed:
- `character-toon-reference` — Toon character model sheet.
- `character-ball-reference` — Ball character model sheet.
- `character-nu-reference` — Nu character model sheet.
- `character-add-reference` — Add character model sheet.
- `varecrazy-channel-emblem-reference` — VAreCrazy Channel emblem/card-back visual.
- `battle-arena-owner-reference` — owner-supplied Arena visual reference.
- `lobby-toon-dominant-concept` — generated Lobby direction with Toon prominent and Ball/Nu/Add supporting.
- `full-site-ui-concept-board` — generated overview of Lobby, Collection, Deck Builder, Shop, Ranking, History, Profile, Battle Arena and navigation map.

**Asset status:** image binaries are not yet committed in this revision. Claude must not assume this Markdown file itself contains the images. The visual descriptions above are binding design guidance, but the actual image attachments still need to be added to the repository before Claude can inspect them directly.

## 10. Owner approval gates
- This guide authorizes visual planning and Lobby-first implementation only, within the boundaries above.
- The generated concept board does not authorize copying inaccurate sample data or introducing new features.
- The owner must approve the Lobby preview before Claude begins the remaining pages.
- Arena production integration remains a separate approval.
