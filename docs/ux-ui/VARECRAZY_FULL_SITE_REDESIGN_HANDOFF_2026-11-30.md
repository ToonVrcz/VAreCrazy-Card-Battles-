# VAreCrazy Card Battles — Full Player-Facing Website Redesign Handoff

> Status: OWNER-APPROVED VISUAL DIRECTION / DESIGN AND FRONTEND REDESIGN HANDOFF  
> Date: 2026-11-30  
> Owner: VAreCrazy project owner  
> UX/UI planning: ChatGPT (Ball)  
> Implementation: Claude  
> Target repository: `ToonVrcz/VAreCrazy-Card-Battles-`

## 1. Owner decision and goal

The owner explicitly approved a full redesign of the player-facing VAreCrazy Card Battles website, covering these seven areas:

1. Lobby — main landing page after login
2. Deck / Card Collection — collection browsing and deck building
3. Battle Arena — match play surface
4. Profile — player identity and progression
5. Shop — in-game shop
6. Ranking — player leaderboard
7. History — match history and battle records

The owner selected the combined visual direction **B + C: Fantasy Adventure × Premium TCG**.

The goal is to make the game feel inviting, exciting, polished, collectible, and immediately playable. The new experience must not look like an admin dashboard, a generic CRUD website, or a collection of rigid data tables. The visual quality should feel like a cohesive fantasy card game, while remaining clear and practical as a browser game.

This is a redesign of the player-facing experience, not permission to rewrite game systems.

## 2. Visual direction: Fantasy Adventure × Premium TCG

### 2.1 Overall atmosphere

- Fantasy Adventure provides warmth, discovery, color, and a sense of entering a living game world.
- Premium TCG provides refined card presentation, strong information hierarchy, collectible value, and polished interaction details.
- Use a colorful fantasy world with rich environmental art, magical details, and a sense of depth.
- Avoid making every page uniformly black or excessively dark.
- Avoid excessive gold ornament, visual noise, tiny text, and panels nested inside panels.
- Use original VAreCrazy identity and assets. Do not reproduce another game's exact UI or artwork.

### 2.2 Palette and surfaces

Starting palette direction (Claude should refine into tokens after inspecting existing assets):
- Deep violet / indigo for primary brand surfaces.
- Midnight blue and charcoal for contrast and depth.
- Warm gold for premium accents, important actions, and selected states.
- Controlled magical accents such as cyan, teal, crimson, green, and amber where appropriate to card types or feedback.
- Brighter, warmer environmental colors may appear in Lobby and Shop to make the world feel alive.

Do not apply one dark background treatment to every screen. Each page may have its own environmental scene or surface treatment while retaining shared tokens.

### 2.3 UI language

- Replace the rigid dashboard/table-first impression with purposeful game-like compositions.
- Use layered surfaces, restrained depth, soft highlights, ornamental framing in selected high-value areas, and clear spacing.
- Cards should be visually prominent, readable, and feel collectible.
- Use distinct, intentional page layouts rather than forcing all seven pages into one repeated template.
- Keep navigation consistent and recognizable.
- Use clear Thai and Latin typography; card names, stats, LP, buttons, and status labels must remain legible.
- Motion should be subtle, responsive, and optional where practical. No animation should delay a player action.

## 3. Page-by-page experience goals

### 3.1 Lobby — Fantasy Adventure Hub

This is the primary entry point after login and should make the player want to start playing.

Priorities:
- Strong welcome/hero area that establishes the VAreCrazy fantasy world.
- Player identity and profile summary.
- A prominent Play / Battle entry point.
- Selected deck preview and a clear route to Deck Builder.
- Events, announcements, and featured content where supported by existing data.
- Shortcuts to Collection, Shop, Ranking, and History.
- Useful game status or progression information only when backed by existing data.
- Avoid a wall of statistic cards. Use a clear visual focal point and a purposeful hierarchy.

The Lobby should feel like a welcoming hub in an adventure world, not an admin dashboard.

### 3.2 Deck / Card Collection — Premium Card Gallery

Priorities:
- Make card artwork the main visual focus.
- Collection grid/gallery with clear card scale and spacing.
- Search, sort, and filters based on fields and categories that actually exist.
- Preserve existing card categories and metadata; do not invent new card mechanics.
- Card detail preview should be polished and easy to inspect.
- Deck Builder should make deck composition and validation understandable.
- Clearly distinguish selected, owned, unavailable, and currently used cards only where the existing data supports those states.
- Do not change deck size, card legality, card rules, or card data.

### 3.3 Battle Arena — Epic Fantasy Battlefield

The Battle Arena is governed by the already approved Arena specifications and prototype. Do not replace or contradict them.

Read and respect:
- `docs/ux-ui/BATTLE_ARENA_V1_LAYOUT_SPEC.md`
- `docs/ux-ui/BATTLE_ARENA_HYBRID_3D_CONCEPT_V1.md`
- `docs/ux-ui/VARECRAZY_CARD_BATTLE_UX_UI_GAMEPLAY_ANIMATION_PREPARATION.md`, especially the owner-approved Hybrid 3D decision section and decision log.

Key approved direction:
- Hybrid 3D Arena: 3D environment / arena / balcony / spectators; 2D HTML/CSS/DOM for functional cards and HUD.
- Toon, Add, Nu, and Ball are seated spectators behind/above the battlefield, not combat units or player avatars.
- Preserve seven character slots and five back-row slots per player.
- Preserve the owner's accepted first Arena visual reference.
- The 3D prototype is visual-only and must remain isolated until separately approved for production integration.

The broader website redesign may align its tokens and navigation with the Arena, but must not silently merge the prototype into production or change its scope.

### 3.4 Profile — Hero's Chronicle

Priorities:
- Clear player identity and avatar/character presentation, using only supported profile data.
- Level, EXP, achievements, and battle statistics only where currently implemented.
- Favorite cards or deck showcase only if data exists.
- A visually rewarding progression presentation without fabricating stats or rewards.
- Make profile information easy to scan.

### 3.5 Shop — Fantasy Marketplace

Priorities:
- Present available shop items as an in-world marketplace / premium game shop.
- Strong item artwork, clear price/currency, and clear item details.
- Make purchase confirmation and insufficient-currency states understandable if those flows exist.
- Preserve the existing economy, item definitions, prices, reward rules, and purchase APIs.
- Do not add real-money purchases, new currencies, or new reward mechanics.

### 3.6 Ranking — Hall of Legends

Priorities:
- A celebratory leaderboard / hall-of-fame presentation.
- Clear rank, player identity, and ranking metric.
- Highlight top placements without making the rest of the list difficult to read.
- Filters or seasons only if supported by existing data.
- Do not invent rankings, seasons, rewards, or ranking formulas.

### 3.7 History — Battle Chronicle

Priorities:
- Present match records as a readable battle chronicle rather than a plain admin table.
- Clear win/loss/result, opponent, date/time, and relevant match details when available.
- Match detail view should make a past battle easy to understand if the existing system provides the data.
- Include empty, loading, and error states.
- Do not fabricate match records or add replay functionality unless it already exists and is verified.

## 4. Shared design system

Claude should define and document reusable tokens/components before applying page-specific polish.

### Tokens
- Brand and semantic colors.
- Typography scale and weights.
- Spacing scale.
- Corner radii and border treatments.
- Surface/elevation/shadow levels.
- Focus, hover, selected, disabled, loading, success, warning, and error states.
- Card presentation rules and responsive card sizing.
- Motion duration/easing and reduced-motion behavior.

### Shared components
- Global navigation and page transitions.
- Player identity summary.
- Primary / secondary / destructive buttons.
- Card tile and card detail preview.
- Modal / dialog / drawer.
- Tabs, filters, search, sorting, and pagination where needed.
- Toast / notification and confirmation patterns.
- Loading skeletons, empty states, and error states.
- Responsive navigation for narrow screens.

Do not force every page to use the same hero, grid, or panel arrangement. Reuse visual language and components, not identical page layouts.

## 5. Navigation and player journey

Create a coherent navigation model that makes the seven destinations easy to reach. The primary play action should be prominent.

Suggested information architecture:
- Lobby
- Play / Battle (entry to the existing supported matchmaking/room flow)
- Cards (Collection and Deck Builder)
- Shop
- Ranking
- History
- Profile

Claude must inspect the current routes and navigation before choosing the exact implementation. Do not invent routes or claim a flow exists until verified.

## 6. Responsive and accessibility requirements

- Desktop/laptop: full visual composition and generous card presentation.
- Tablet: reorganize content intentionally; preserve readable card sizes and useful controls.
- Mobile: redesign the composition for narrow screens; do not simply shrink desktop layouts.
- Touch targets must be comfortable and primary actions reachable.
- Respect safe-area insets where relevant.
- Keyboard focus must be visible.
- Maintain sufficient contrast and do not rely on color alone for important states.
- Provide reduced-motion behavior; avoid mandatory decorative animation.
- Provide a static/low-effects fallback where visual effects or WebGL are unavailable.

## 7. Performance requirements

This remains a browser-based web game.

- Inspect the existing stack and reuse it where possible.
- Avoid unnecessary dependencies and large assets.
- Do not introduce another framework or renderer without explicit owner approval.
- Optimize image formats, dimensions, compression, and loading strategy.
- Lazy-load non-critical/offscreen art when appropriate.
- Avoid excessive blur, particle effects, continuous animation, and expensive filters.
- Keep interactions responsive on lower-end devices.
- Measure and report relevant performance changes; do not claim performance improvements without testing.

The already approved isolated Hybrid 3D Arena prototype is the only current exception that permits Three.js for its visual-only 3D scene. That approval does not authorize adding Three.js to the rest of the website.

## 8. Mandatory implementation workflow for Claude

### Phase 0 — Audit before editing
1. Inspect the latest `main` and all relevant active branches/PRs.
2. Inspect the current player-facing routes, pages, components, CSS, assets, and data sources.
3. Identify which of the seven requested pages already exist, which are partial, and which are not implemented.
4. Map each proposed redesign to actual files and existing data/API contracts.
5. Report conflicts, missing assets, unsupported data, and risks before making broad changes.

### Phase 1 — Design foundation
1. Create the shared design tokens and component foundation.
2. Redesign the global navigation.
3. Build the Lobby as the first complete reference page.
4. Present screenshots or a reviewable preview for owner feedback before expanding the redesign.

### Phase 2 — Page rollout
After the Lobby direction is accepted, apply the design system to:
1. Deck / Card Collection
2. Profile
3. Shop
4. Ranking
5. History
6. Battle Arena visual alignment (without bypassing its separate approval boundaries)

Work in small, reviewable slices. Do not rewrite all pages in one risky change.

### Phase 3 — QA
- Test all existing player flows that the redesign touches.
- Verify loading, empty, error, disabled, and success states.
- Verify responsive layouts at desktop, tablet, and mobile breakpoints.
- Check keyboard navigation and focus visibility.
- Check that card text and stats remain readable.
- Run existing tests and add/update UI tests where appropriate.
- Report browser/device coverage and known limitations honestly.

## 9. Strict scope boundaries — do not change

Unless the owner separately approves in writing, this handoff does NOT authorize changes to:
- Game rules or gameplay logic.
- HP, ATK, DEF, card stats, card effects, card data, or balance.
- Deck size, deck validation rules, or slot counts.
- Matchmaking behavior or server-authoritative state.
- Game Engine, server room orchestration, or event contracts.
- API contracts, database schema/migrations, Supabase policies, authentication, or secrets.
- Reward/economy logic, currency rules, item prices, or purchase behavior.
- CMS/admin workflows.
- Hidden-information rules or opponent redaction.
- Production deployment, merging to `main`, or integration of the Hybrid 3D Arena prototype.

The redesign should consume existing supported data and actions. If a desired visual feature needs new backend data or functionality, document it as a proposal and ask the owner first.

## 10. Branching, review, and deliverables

- Work on a dedicated redesign branch; do not work directly on `main`.
- Keep the existing Battle Arena prototype branch/PR separate.
- Use small commits with clear messages.
- Keep the pull request in Draft until the owner reviews it.
- Do not merge or deploy without explicit owner approval.

Expected deliverables:
1. Current-state audit and route/file map.
2. Shared design system specification/tokens.
3. Redesigned Lobby implementation and review screenshots.
4. Page-by-page implementation plan and progress.
5. Responsive and accessibility QA notes.
6. Test results and performance notes.
7. Clear list of anything blocked by missing assets or unsupported backend data.

## 11. Definition of success

The redesign is successful when:
- The site feels like one cohesive Fantasy Adventure × Premium TCG game world.
- The Lobby makes the player want to play and clearly guides the next action.
- Cards and card artwork are treated as premium content.
- Each page has a purpose-built composition rather than a generic dashboard layout.
- Navigation is intuitive and consistent.
- Desktop, tablet, and mobile are deliberately supported.
- Existing gameplay, data, security, and server-authoritative behavior remain intact.
- The implementation is tested and reviewable before merge.

---

**Owner's final visual choice:** B + C — Fantasy Adventure × Premium TCG.  
**Owner's request:** Redesign the Lobby and all six other player-facing areas listed in Section 1 so the game looks attractive, inviting, polished, and fun to play — not rigid or like the old interface.  
**Implementation instruction:** Claude should read this handoff and the linked Arena specifications, audit the current application, then execute the work in the phases above while respecting every scope boundary.
