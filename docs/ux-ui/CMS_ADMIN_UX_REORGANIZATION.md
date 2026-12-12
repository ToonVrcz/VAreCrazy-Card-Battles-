# VAreCrazy Card Battle — CMS Admin UX Reorganization
Date: 2026-12-01
Status: UX proposal / documentation only. No application code, schema, game rules, data, or production services changed.
Owner: Toon

## 1. Goal

Reorganize the existing Admin CMS so the owner and editors can find tasks quickly, understand what each setting affects, and safely manage current and future card/game systems.

This is an information-architecture and usability plan, not authorization to change game behavior. Existing capabilities must be preserved unless the owner explicitly approves removal or replacement.

## 2. UX principles

1. Use task-oriented Thai labels, with English technical terms shown secondarily where useful.
2. Group related tools; avoid exposing every advanced setting at the same navigation level.
3. Keep common actions visible and advanced controls inside clearly named sections.
4. Show status, permissions, validation errors, and engine compatibility before a user saves or publishes.
5. Never imply that an Admin setting affects matches unless the running game actually reads it.
6. Keep destructive actions explicit, confirmed, and auditable.
7. Responsive layout: desktop-first, usable on tablet and mobile.
8. Preserve existing role-based permissions and server-side validation.

## 3. Proposed navigation

### Overview
- Dashboard
- Recent activity
- Items needing review
- System health / compatibility notices (read-only indicators; no secret values)

### Card Studio
- All cards
- Create card
- Card types / templates (initially informational; adding a type requires a separate approved implementation)
- Effect Builder
- Card frames
- Media library
- Import / Export

### Game Systems
- Evolution chains
- Fusion partners
- Fusion recipes
- Story links
- Affiliation & Synergy
- Elements
- Classes / Race / Gender taxonomy

### Game Rules
- Rules overview
- Deck validation rules
- Battle / combat rules
- Economy / shop settings

Each rule must display one of:
- **ใช้ในเกมจริง** — confirmed read by the active engine/server.
- **ใช้เฉพาะหน้า Admin** — affects Admin validation/display only.
- **ข้อมูลออกแบบ** — stored for reference; does not currently affect matches.
- **ต้องตรวจสอบ** — behavior has not been verified.

### Publishing
- Draft queue
- Review queue
- Approved queue
- Published cards
- Archived cards
- Audit history

### Administration
- Admin users & roles
- My account
- Audit log

Navigation visibility must respect existing permissions. Do not expose write actions to read-only roles.

## 4. Dashboard layout

The first screen should answer four questions:
1. What needs my attention?
2. Which cards are incomplete or blocked?
3. What changed recently?
4. Are any settings marked unsupported or not connected to the game engine?

Suggested dashboard cards:
- Total cards by workflow status
- Cards missing artwork
- Cards with unsupported / inactive effects
- Items waiting for review or publishing
- Recent admin changes
- Engine compatibility warnings

Dashboard counts must be calculated from real API data. Do not use hard-coded sample figures.

## 5. Card Studio workflow

### Card list
- Search by name and Character ID.
- Filters: card type, level, element, status, missing artwork, effect compatibility.
- Sort: recently updated, name, level, status.
- Compact/list and visual/grid presentation.
- Clear status badges and bulk actions only where the current API supports them.

### Card editor
Use a predictable section order:
1. Basic information — ID, name, card type, level, chain.
2. Card artwork — preview, upload, render mode, frame.
3. Battle stats — HP, ATK, DEF (do not alter values as part of this UX project).
4. Classification — element, race, class, taxonomy.
5. Abilities — Effect Builder and player-facing wording.
6. Game-system links — Evolution, Fusion, Story, affiliation.
7. Shop — points / Vrcoin price.
8. Preview & validation — visible warnings and publish readiness.
9. Save / workflow actions — keep draft save separate from submit/review/publish.

Use collapsible sections for advanced fields, but never hide validation errors.

## 6. Effect Builder

- Separate player-facing card text from machine-executable configuration.
- Show Supported / Experimental / Deprecated / Unsupported status next to every option.
- Disable unsupported combinations rather than allowing a card to appear functional when the engine ignores it.
- Explain why a configuration is invalid in plain Thai.
- Preview the resulting card text before saving.
- Server validation remains authoritative; client validation is assistance only.

## 7. Game Systems pages

Give each system its own page with:
- What this system does.
- Whether it currently affects live matches.
- Related cards / records.
- Validation rules.
- Create/edit actions according to role.
- Audit history.

Do not combine separate Fusion partner data and Fusion recipe data into one ambiguous editor. Clearly label their current behavior and engine connection.

Evolution chain management should make chain membership and level progression visible. Until a dedicated safe API/UI exists, keep the existing card editor behavior and label the chain page as planned rather than creating a fake editor.

## 8. Rules and compatibility clarity

The existing audit found that not every row in `game_rules` drives the game engine. The new UI must not present all rows as live controls.

Before any rule is made editable for live matches:
- Verify the server/engine reads it.
- Define allowed value shape and range.
- Define when it takes effect (new games only is the default proposal).
- Add server-side validation and tests.
- Preserve server-authoritative behavior.
- Obtain owner approval for any rule or balance change.

## 9. Publishing flow

Use a clear progress path:
Draft → In Review → Approved → Published → Archived

For every transition, show:
- Current status and next allowed action.
- Required permission.
- Blocking validation errors.
- Non-blocking warnings.
- Whether the card has unsupported effects or missing required media.

Do not bypass existing server workflow gates with direct database updates.

## 10. Roles and usability

Preserve existing roles:
- super_admin
- card_editor
- reviewer
- publisher
- viewer

Show unavailable actions as disabled with a short explanation where useful. Do not rely on hidden UI alone; server authorization remains mandatory.

## 11. Implementation phases

### Phase 0 — UX foundation (this document)
- Agree on navigation, page grouping, terminology, and dashboard priorities.
- No production changes.

### Phase 1 — Safe layout refactor
- Reorganize navigation and page layout without changing APIs, database schema, card data, engine behavior, or permissions.
- Preserve all existing workflows.
- Add responsive behavior and accessibility basics.
- Test every role and existing action.

### Phase 2 — Card Studio usability
- Improve card list filters, editor sections, validation summaries, and media handling UX.
- Do not change card values or effect semantics.

### Phase 3 — Game Systems organization
- Give existing systems clear pages and compatibility labels.
- Implement only UI for APIs that already exist.
- Mark missing APIs/editors as planned; do not fake functionality.

### Phase 4 — Rules & effect safety
- Make registry and engine compatibility visible.
- Only wire additional settings into the engine after a separate design, tests, and owner approval.

### Phase 5 — Test / preview tools
- Add an isolated, in-memory test-game preview only after its scope and safety are approved.
- No production writes from preview.

## 12. Acceptance criteria

- A card editor can reach the main card fields without navigating unrelated system settings.
- Every menu item has a clear purpose and consistent Thai terminology.
- Existing card CRUD, image upload, workflow, import/export, Effect Builder, Signature editor, frames, economy, avatars, site images, rules, synergy, and user administration remain accessible.
- Role permissions are unchanged.
- Unsupported effects and non-engine rules are clearly identified.
- No game logic, HP/ATK/DEF, rules, card data, rewards, database schema, API contracts, authentication, or server-authoritative behavior changes in Phase 1.
- No deploy or merge to main without the owner's explicit instruction.

## 13. Explicit non-goals

This proposal does not authorize:
- Adding a new card type to the database or engine.
- Changing card stats or effect behavior.
- Changing game rules, rewards, economy, or matchmaking.
- Applying migrations or changing Supabase data.
- Replacing existing CMS features before parity is verified.
- Deploying or merging to main.

## 14. Source findings used

Based on current repository files:
- `public/admin.html` — existing Admin page and navigation/editor structure.
- `src/server/service.ts` — roles, permissions, card workflow, validation, media, audit.
- `src/server/gamedata.ts` — rules and game-system APIs.
- `src/engine/effect-registry.ts` and `src/engine/effects.ts` — effect options and actual engine parser.
- `docs/system-audit/CMS_ADMIN_AUDIT.md` — verified system inventory and gaps.
- `docs/CMS-EXTENSIBILITY-GAP-ANALYSIS.md` — extensibility proposals.

If implementation status differs from these sources, verify the current branch and production state before coding.
