# GAME ANIMATION SPECIFICATION
## VAreCrazy Card Battles

- Document type: Game UX / Animation Specification
- Status: Approved scope — ready for implementation planning
- Platform: Web browser (desktop and mobile)
- Audience: Claude — System Architect / Developer
- Product owner: Toon
- Scope: Card, board, UI, visual effects, and sound feedback
- Explicit exclusion: Animated character sprites, rigs, or 3D character animation

---

## 1. Purpose and product direction

This document defines the shared animation standard for VAreCrazy Card Battles. The goal is a polished modern digital trading-card game experience: expressive card presentation, readable combat feedback, satisfying Spell/Trap effects, and memorable Evolution/Fusion sequences.

The game is a web-based card game. Prioritize browser performance, responsive layouts, fast interaction, and reliable behavior on desktop and mobile.

Focus animation on:
- Cards moving, lifting, flipping, appearing, and leaving the board.
- Summoning, Spell, Trap, battle, ability, Evolution, and Fusion effects.
- Clear feedback for HP, ATK, DEF, damage, healing, and status changes.
- Board/UI transitions, turn/phase presentation, victory/defeat, and sound feedback.

### 1.1 Explicitly out of scope for now

Do not implement:
- Animated character sprites or 2D character rigs.
- 3D character models, locomotion, or character combat animation.
- Facial animation, lip-sync, or character voice acting.
- A character animation pipeline or character animation editor.

Card art may be presented with motion, glow, lighting, particles, silhouettes, frames, and other effects. These are card/UI effects, not character animation.

---

## 2. Non-negotiable implementation constraints

1. Do not change game rules. Animation visualizes existing behavior only.
2. Do not change HP, ATK, DEF, card values, effect values, turn rules, combat resolution, or card behavior.
3. Do not change database schema, API contracts, server logic, or authoritative calculations without explicit owner approval.
4. Do not add or replace the game engine.
5. Keep PvP server-authoritative. The server/game state remains the source of truth. Animation must never decide an action result.
6. Do not make animation completion a prerequisite for resolving a game action. Visual playback follows an already-confirmed result.
7. Do not invent events. Play an effect only when its corresponding real event or confirmed state transition occurs.
8. Do not make the interface unresponsive. Players must be able to continue, skip, or shorten presentation where appropriate.
9. Preserve existing gameplay and UI behavior. Avoid unrelated refactors.
10. Keep effects responsive across desktop and mobile.

If the current event system does not expose enough information for an effect, document the missing event data and propose the smallest safe integration. Do not silently modify gameplay logic to make an animation possible.

---

## 3. Centralized, event-driven animation system

Implement a reusable presentation layer rather than unrelated animations scattered across individual components.

### 3.1 Conceptual responsibilities

Use the existing project architecture where possible. The system should provide these responsibilities:
- Animation controller: queues, starts, skips, cancels, and coordinates sequences.
- Animation registry: maps event/effect identifiers to reusable sequences.
- Card motion: reusable card movement and transform effects.
- VFX layer: particles, glow, impact, beams, circles, and overlays.
- Combat feedback: damage, healing, HP, ATK, DEF, and status feedback.
- Audio feedback: optional sound cues linked to presentation events.
- Animation settings: speed, reduced motion, sound, and skip preferences.

These are conceptual responsibilities, not mandatory filenames. Do not create duplicate modules if equivalent systems already exist.

### 3.2 Event flow

1. Existing game engine/server produces or confirms a game event.
2. Client receives the event or observes the confirmed state transition.
3. Animation controller maps the event and payload to a presentation sequence.
4. Presentation layer plays card movement, VFX, numeric feedback, and optional sound.
5. Sequence finishes, is skipped, or is shortened.
6. Board remains synchronized with authoritative game state.

Conceptual event categories include CARD_DRAWN, CARD_PLAYED, CARD_REVEALED, CARD_SET, CARD_DESTROYED, CARD_SENT_TO_GRAVEYARD, CARD_RETURNED_TO_HAND, CARD_BANISHED, SUMMON_RESOLVED, ATTACK_DECLARED, ATTACK_RESOLVED, DAMAGE_APPLIED, HEALING_APPLIED, STAT_CHANGED, SPELL_ACTIVATED, TRAP_ACTIVATED, EFFECT_RESOLVED, EFFECT_NEGATED, EVOLUTION_RESOLVED, FUSION_RESOLVED, TURN_CHANGED, PHASE_CHANGED, MATCH_WON, and MATCH_LOST.

These are examples for mapping only. Claude must inspect the current event/state model and reuse its real event names and payloads. Do not rename or alter existing contracts just to match this document.

### 3.3 Sequence coordination

- A sequence may contain multiple visual steps, but must have a maximum duration and a skip path.
- Critical feedback (damage, healing, stat change, destruction, match result) must remain readable when a sequence is skipped.
- If several events arrive quickly, prioritize gameplay clarity over cinematic presentation.
- Avoid overlapping effects that obscure cards, targets, HP, or important controls.
- Handle stale, interrupted, cancelled, or out-of-order presentation events safely.
- Use event IDs or another safe deduplication mechanism if the current event stream can deliver an event more than once.
- Never delay authoritative state updates while waiting for a visual sequence.

---

## 4. Global visual and motion standards

### 4.1 Motion principles

- Motion communicates cause, direction, target, and result.
- Use smooth acceleration/deceleration; avoid random or excessive bouncing.
- Use consistent timing for similar actions.
- Keep the card readable during flips and movement.
- Avoid long idle loops and unnecessary perpetual particles.
- Reserve strong visual emphasis for important actions.
- Effects must not cover critical text or make card values difficult to read.

### 4.2 Suggested timing ranges

These are initial design targets, not gameplay rules. Tune them after testing on real devices.

| Interaction / effect | Suggested duration |
|---|---:|
| Hover / selected lift | 120–220 ms |
| Button and small UI feedback | 100–180 ms |
| Card slide / reposition | 180–350 ms |
| Card flip / reveal | 300–550 ms |
| Draw presentation | 250–500 ms |
| Summon presentation | 450–900 ms |
| Spell / Trap activation | 350–750 ms |
| Attack movement | 250–450 ms |
| Impact / hit feedback | 180–400 ms |
| Damage / healing number | 650–1,100 ms |
| Destruction / graveyard movement | 350–700 ms |
| Evolution / Fusion showcase | 1,000–2,000 ms |
| Turn / phase transition | 250–500 ms |
| Victory / defeat presentation | 700–1,500 ms |

Routine gameplay should feel faster than special showcases. Provide a fast or reduced-motion path.

### 4.3 Browser implementation guidance

- Prefer CSS transform and opacity for common transitions.
- Use requestAnimationFrame for custom frame-based work only when needed.
- Prefer compositor-friendly properties.
- Avoid repeatedly animating layout-heavy properties when transforms can achieve the same result.
- Avoid excessive blur, huge particle counts, full-screen filters, and stacked shadows on low-powered devices.
- Reuse existing project libraries and patterns. Do not add a large animation dependency without a clear technical reason.
- Clean up timers, animation frames, listeners, and temporary DOM elements after completion or cancellation.

---

## 5. Required animation inventory

The inventory defines the approved scope. It does not mean every effect must be delivered in one release. Priorities are in Section 9.

### 5.1 Card movement and card-state presentation

Required:
- Card hover / lift.
- Card selected / highlighted.
- Card drag or preview movement, if supported by the current interaction model.
- Card slide from hand to board.
- Card repositioning between valid board locations.
- Card rotate / tilt for emphasis.
- Card flip from back to front.
- Card reveal / face-up presentation.
- Card set / face-down presentation.
- Card draw from deck to hand.
- Card return from board to hand.
- Card sent to graveyard.
- Card banished / removed from play.
- Card destroyed.
- Card shuffle / deck interaction feedback.
- Target-selection highlight and target lock.
- Invalid-action feedback that does not imply an invalid action succeeded.

Acceptance:
- Final card location and face state match confirmed game state.
- Animation does not change card ownership, identity, or game state.
- Card text and stats remain legible.

### 5.2 Summon presentation

Required:
- Normal Summon presentation.
- Special Summon presentation.
- Element-based summon effect.
- Summon circle / floor sigil.
- Energy gathering and release.
- Summon flash / burst.
- Card entrance and landing.
- High-rarity or Signature-card presentation.
- Optional summon aura around the card.

Element identity can use color, geometry, particle style, and energy behavior. Effects must remain distinct without relying on color alone; use shape and motion cues too.

No animated character body or character rig is required.

### 5.3 Battle and combat feedback

Required:
- Attack declaration indicator.
- Attacking card lift / lunge / movement toward target.
- Projectile, slash, beam, or energy travel where appropriate.
- Target impact.
- Physical-hit / magical-hit distinction.
- Critical-hit emphasis, only if a real critical-hit event exists.
- Defense / block impact.
- Damage number.
- HP reduction and HP bar transition.
- Card destruction after confirmed battle resolution.
- Direct-attack presentation.
- Brief screen shake or board impact, used sparingly.
- Clear indication of attacker, target, and result.

Rules:
- Never infer a hit, miss, critical hit, or damage amount from animation.
- Use the actual confirmed result and actual value supplied by game state.
- If an attack is cancelled or negated, show the correct cancellation/negation result instead of a successful-hit sequence.

### 5.4 Spell and Trap presentation

Required:
- Spell activation / card reveal.
- Trap reveal / activation.
- Magic circle / rune.
- Energy beam / projectile.
- Explosion / burst.
- Shield / protection barrier.
- Counter / response presentation.
- Negation / cancellation.
- Continuous-effect aura.
- Effect target highlight.
- Effect resolution success / failure feedback where meaningful.

The effect visual must fit the card's actual effect category. Do not show a shield for an unrelated effect or an explosion for a non-damaging effect merely for spectacle.

### 5.5 Ability, status, and stat feedback

Required:
- ATK increase / decrease.
- DEF increase / decrease.
- HP healing / recovery.
- HP damage.
- Buff / debuff application.
- Status icon appear / disappear.
- Protective effect / immunity feedback if supported by the game.
- Stat aura or border emphasis.
- Numeric stat transition.
- Floating plus/minus values and labels.
- Effect source-to-target visual connection where useful.

Rules:
- Display actual before/after values.
- Distinguish ATK, DEF, HP, damage, and healing using icons/labels as well as color.
- Do not rely on color alone.
- Avoid duplicate floating numbers for the same underlying event.

### 5.6 Evolution presentation

Suggested sequence, adapted to actual Evolution rules and current board layout:
1. Identify and highlight valid Evolution source/material cards.
2. Lift or float the relevant cards.
3. Gather energy around the materials.
4. Show a transition / transformation burst.
5. Present the evolved card.
6. Reveal the evolved card face and name.
7. Transition to the confirmed final board state.
8. Show actual resulting stats and actual stat changes.

Respect current Evolution rules and material requirements. Do not change material count, card zones, costs, or resolution order.

### 5.7 Fusion presentation

Suggested sequence, adapted to actual Fusion rules:
1. Highlight the actual Fusion materials.
2. Lift the materials from their current zones as permitted by existing rules.
3. Pull materials toward a shared energy point.
4. Show a Fusion circle / energy convergence.
5. Show the Fusion burst.
6. Reveal the resulting Fusion card.
7. Transition to the confirmed final board state.
8. Show actual resulting stats and actual stat changes.

Do not imply an invalid Fusion succeeded. Do not change material consumption or Fusion resolution.

### 5.8 Dynamic UI and presentation

Required:
- HP bar decrease / increase.
- ATK / DEF number transitions.
- Floating damage / healing / stat-change numbers.
- Buff / debuff / status icon transitions.
- Combo or chain indicator if supported by the game.
- Level / EXP / progression feedback if those systems exist.
- Turn transition.
- Phase transition.
- Match result presentation: victory / defeat.
- Relevant board overlay / background emphasis.
- Camera-like zoom or focus effect, implemented as web UI presentation rather than an actual 3D camera.
- Notification / popup entrance and exit.
- Sound cues for important actions.

Only show progression indicators such as EXP or Level Up when the corresponding system and event actually exist.

---

## 6. Sound feedback

Sound is part of the presentation system but must be optional.

Required sound categories:
- Card draw / movement.
- Card flip / reveal.
- Summon.
- Spell activation.
- Trap activation.
- Attack declaration.
- Impact / damage.
- Healing / buff / debuff.
- Destruction.
- Evolution.
- Fusion.
- Turn / phase change.
- Victory / defeat.

Rules:
- Provide independent sound enable/disable control.
- Respect browser autoplay restrictions; do not assume audio can play before user interaction.
- Avoid excessive overlapping sounds and sudden volume differences.
- Important information must also be visual; sound is never the only feedback.
- Character voice acting and character voices are outside this scope.

---

## 7. Player controls and accessibility

Provide settings appropriate to the existing UI:
- Animation: On / Reduced / Off (or equivalent).
- Animation speed: Normal / Fast, if practical.
- Skip button for long showcase sequences.
- Sound effects: On / Off.

Behavior:
- Off removes nonessential motion while retaining clear state and result feedback.
- Reduced shortens movement, reduces particles, avoids screen shake, and avoids intense full-screen effects.
- Respect browser/device prefers-reduced-motion.
- Do not trap keyboard focus in an animation overlay.
- Keep controls usable with touch and keyboard where supported by the existing game.
- Avoid rapid high-contrast flashing and intense strobing; use brief fades or controlled pulses.

---

## 8. PvP synchronization and state correctness

This section is mandatory.

- The authoritative game result is applied independently of animation playback.
- Both players see the same confirmed event and outcome, even if their devices play at different speeds.
- Do not assume identical frame rates, latency, screen dimensions, or animation settings.
- A client may skip or reduce its own animation without changing the other player's presentation or match state.
- Animation timing must never determine turn ownership, attack validity, damage, card destruction, or match completion.
- If events arrive during an animation, queue or collapse presentation safely according to priority.
- When reconnecting or rehydrating board state from the server, do not replay old combat sequences as new actions.
- Use stable event identity / deduplication if supported by the current event model.
- If an event is missing or presentation fails, the board must still show the correct authoritative state.

---

## 9. Implementation priorities and rollout

### P0 — Gameplay clarity and essential feedback

Deliver first:
- Card hover / selected / target highlight.
- Card play / slide to board.
- Card flip / reveal / set.
- Card draw.
- Card destroy / graveyard / return / banish, according to existing actions.
- Attack declaration and target indication.
- Attack movement and impact.
- Damage number and HP transition.
- ATK / DEF change feedback.
- Spell / Trap activation and resolution feedback.
- Skip / reduced-motion behavior.
- Event-to-animation mapping and safe cancellation/deduplication.

P0 is the minimum professional animation layer. It must be reliable before cinematic effects are expanded.

### P1 — Signature card-game presentation

Deliver after P0:
- Normal / Special / Elemental Summon presentation.
- More expressive Spell / Trap VFX.
- Buff / Debuff / Shield / Negate effects.
- Better destruction and graveyard transitions.
- Turn / phase transitions.
- Victory / defeat presentation.
- Core sound feedback.
- Animation speed and sound settings.

### P2 — Special showcases and polish

Deliver after P1:
- Evolution cinematic.
- Fusion cinematic.
- Signature / high-rarity card showcase.
- More distinctive element-specific VFX.
- Combo / chain presentation where supported.
- Additional board atmosphere and subtle camera-like focus effects.
- Fine-grained visual polish and optional sound layering.

Do not begin P2 while P0 has unresolved correctness, performance, or PvP synchronization issues.

---

## 10. Web performance and responsive behavior

The game must remain usable on desktop and mobile browsers.

Requirements:
- Adapt animation distance and scale to current card/board layout.
- Avoid fixed-pixel assumptions that break on narrow screens.
- Keep touch targets usable and prevent effects from intercepting pointer input.
- Ensure overlays do not block required controls.
- Limit simultaneous particles and expensive effects on mobile.
- Use reduced-quality or simplified effects when performance is constrained.
- Prevent layout shifts during animation.
- Avoid unnecessary full-board re-rendering for a local visual effect.
- Release temporary assets and DOM nodes after use.
- Handle tab backgrounding, page visibility changes, and interrupted animations gracefully.
- Test narrow mobile and common desktop viewport sizes.
- Animation failures must not break card interaction.

Suggested target:
- Routine interactions should feel responsive and smooth on supported devices.
- Prefer 60 FPS where device capability allows, but correctness and input responsiveness take priority over visual complexity.
- If performance drops, simplify particles, blur, shadows, and simultaneous effects before reducing gameplay-feedback clarity.

---

## 11. Visual consistency

Create a coherent visual language:
- Card motion uses consistent lift, travel, landing, and easing behavior.
- Spell, Trap, Summon, Battle, Evolution, and Fusion are visually distinguishable.
- Element effects have distinct visual identities.
- Important effects have a clear start, focal moment, and finish.
- Routine actions are quick; major actions receive more emphasis.
- Keep card frames, art, text, and stats visible whenever possible.
- Reuse effect components and design tokens instead of creating inconsistent one-off effects.

Avoid:
- Excessive glow on every card.
- Constant screen shake.
- Unreadable full-screen effects.
- Long animations for routine actions.
- Effects that hide the actual board state.
- Visual effects that imply mechanics the game does not have.

---

## 12. Testing and acceptance criteria

Before marking an animation feature complete, verify:

### Functional correctness
- It triggers only from the correct real event.
- It displays the correct card, target, and values.
- It ends in the correct visual state.
- It does not change gameplay state or rules.
- It does not duplicate when the same event is received more than once.
- It handles cancellation, interruption, reconnection, and rapid consecutive events safely.

### PvP
- Both clients show the same event outcome.
- Different animation settings do not change match results.
- Skipping an animation does not skip or alter a game action.
- The authoritative board state remains correct if an animation fails.

### Usability
- Important card text and values remain readable.
- Players can continue interacting when appropriate.
- Long sequences can be skipped.
- Reduced-motion and animation-off modes work.
- Sound can be disabled independently.

### Device and performance
- Test desktop and mobile browsers.
- Test narrow and wide viewports.
- Test rapid repeated actions.
- Test low-performance conditions and background-tab recovery.
- Confirm no persistent timers, listeners, overlays, or animation nodes remain after completion.

### Regression
- Existing game rules and card effects are unchanged.
- Existing HP / ATK / DEF values are unchanged.
- Existing API and database contracts are unchanged.
- Existing gameplay tests continue to pass.
- Add or update presentation tests where the project already has an appropriate test framework.

A feature is not complete merely because the effect looks correct in a screenshot. It must also be correct under real game events and normal player interaction.

---

## 13. Required workflow for Claude

1. Inspect the current main branch and identify the actual rendering, event, board, card, and PvP synchronization architecture.
2. Audit existing animations before implementation. Reuse what already works; do not duplicate it.
3. Produce an inventory with three statuses: Already implemented and verified; Partially implemented / needs improvement; Not implemented / not found.
4. Map each approved animation to real event(s), current UI component(s), and implementation location.
5. Identify missing event payloads or technical blockers. Do not change gameplay contracts without approval.
6. Propose a phased implementation plan beginning with P0, including files to modify, risks, and tests.
7. Wait for owner approval before code changes outside the explicitly approved scope.
8. Implement in small, reviewable steps. Keep each step focused and test it.
9. Report files changed, behavior added, tests run, results, and known limitations.
10. Do not merge unrelated work or deploy without explicit approval.

### Required audit table

| Animation | Current status | Real event / trigger | Existing file/component | Gap / risk | Priority |
|---|---|---|---|---|---|
| Card draw | To be audited | Inspect current event model | Inspect current code | Do not assume | P0 |
| Card play / movement | To be audited | Inspect current event model | Inspect current code | Do not assume | P0 |
| Card flip / reveal | To be audited | Inspect current event model | Inspect current code | Do not assume | P0 |
| Attack / impact | To be audited | Inspect current event model | Inspect current code | Do not assume | P0 |
| Damage / HP | To be audited | Inspect current event model | Inspect current code | Do not assume | P0 |
| Spell / Trap | To be audited | Inspect current event model | Inspect current code | Do not assume | P0/P1 |
| Evolution | To be audited | Inspect current event model | Inspect current code | Do not assume | P2 |
| Fusion | To be audited | Inspect current event model | Inspect current code | Do not assume | P2 |
| Victory / defeat | To be audited | Inspect current event model | Inspect current code | Do not assume | P1 |

---

## 14. Definition of done

The animation system is ready for release when:
- P0 inventory is implemented and verified against real gameplay events.
- No game rules, card stats, or authoritative calculations were changed.
- PvP outcomes remain correct and synchronized.
- Animation can be skipped or reduced without affecting gameplay.
- Desktop and mobile usability has been tested.
- No critical performance or interaction regression remains.
- Existing tests pass and relevant new tests are included.
- The owner has reviewed and approved the implementation.

---

## 15. Final direction

**VAreCrazy Card Battles is a web card game, not a character-animation game.**

The visual ambition should be high, but implementation should focus on cards, the board, combat, Spell/Trap effects, numeric feedback, Evolution, Fusion, and polished UI presentation.

Build a strong reusable animation foundation first. Make gameplay readable and responsive before adding elaborate cinematic effects. Character animation is explicitly outside the current scope.
