# Tournament Lobby & Dynamic Bracket — Owner Handoff
**Date:** 2026-12-23  
**Owner:** Toon  
**Target implementer:** Claude  
**Repository:** `ToonVrcz/VAreCrazy-Card-Battles-`  
**Status:** Design handoff for review/implementation. This document does not authorize deployment.

## 0. Owner decisions 2026-12-23 (these override anything below that conflicts)

- Friendly rooms: **one random draw at the start, then a fixed bracket**. Winners follow the connector lines. This replaces "random re-pairing each round" in sections 6, 7, 12 and 13 for friendly rooms only. Official Admin events keep the random-per-round draw.
- Friendly rooms: the Host may start with **any number of players from 4 up to the room capacity**. Empty places of the power-of-two bracket are BYEs, all in round 1. Nobody is removed for an unsupported count, so the overflow handling in section 5 is not needed.
- Built first (branch `feat/tournament-bracket`): the two items above, the two-sided bracket and the arena background. Still to build: private room code, Host-only mode and player removal, lobby spectators, champion presentation.

## 1. Purpose

Redesign the player-created Friendly Tournament flow into a real tournament room:

**Create Room → Waiting Lobby → Join as Player or Spectator → Host Starts → Server Draws Matches → Deck Preparation → Battles → Winners Advance → Champion**

The room must look and feel like a VAreCrazy esports arena. Its tournament board should visually resemble the supplied tournament-bracket reference, but use the game's existing purple / midnight / gold design language.

This is an extension and redesign of the existing Tournament feature, not a request to build a second tournament engine.

## 2. Existing implementation to preserve

The repository already contains the tournament foundation. Before changing anything, inspect the current `main` branch and the latest implementation, especially:

- `src/server/tournament.ts`
- `src/server/tournament-flow.ts`
- `src/server/tournament-admin.ts`
- `src/server/tournament-types.ts`
- `src/server/tournament-prizes.ts`
- `src/engine/tournament-pairing.ts`
- `src/engine/tournament-rules.ts`
- `src/engine/tournament-time.ts`
- `public/play.html`
- `public/admin.html`
- migrations `082_tournaments` and `083_tournament_friendly`
- `docs/superpowers/specs/2026-12-15-tournament-design.md`

Existing approved rules and constraints remain in force unless this document explicitly changes the Friendly-room user flow:

- Supported player counts: **4, 6, 8, 10, 12, 16, 18, 24, 32**.
- Random pairing; an odd player receives a bye. Do not give a second bye while a player without a bye is available.
- Single elimination.
- Existing round policy: earlier rounds Bo1; the last two rounds Bo3 (first to 2).
- Existing room/game engine, deck validation, turn timer, disconnect handling, spectator mechanism and result settlement must be reused.
- Deck preparation default 5 minutes; existing allowed range 1–15 minutes.
- Between-game deck window default 60 seconds; existing range 15–300 seconds, with 0 meaning no deck changes.
- Tournament card restrictions are validated server-side at every required boundary.
- Friendly rooms award **no Point, Coin, official trophy or official Hall of Fame placement**.
- Official Admin-created tournaments remain separate and keep their existing prize/audit behavior.
- Do not change HP/ATK, game rules, normal PvP rewards, or the core Game Engine.
- Do not deploy or merge to `main` without the owner's explicit approval.

## 3. Create Room — Host setup

A player can create a Friendly Tournament room. The creator becomes the **Host** and controls the waiting lobby.

### Required settings

| Setting | Requirement |
|---|---|
| Room name | Required; short readable name |
| Player capacity | Choose one supported size: 4 / 6 / 8 / 10 / 12 / 16 / 18 / 24 / 32 |
| Maximum card level | Existing choices: Lv.15 / Lv.40 / Lv.70 / Lv.99 |
| Deck preparation time | 1–15 minutes; default 5 minutes |
| Between-game deck time | Existing setting; default 60 seconds |
| Turn timer | Existing supported setting / game default |
| Room visibility | Public or Private |
| Room password/code | Required for Private rooms; never expose a secret in public room listings |

Display a clear summary of the format before the Host creates the room: player capacity, expected rounds, Bo1/Bo3 policy, card limit and preparation time.

Do not invent new tournament sizes or silently change the existing allowed-size list.

### Host role

- The creator is Host, but Host participation in the tournament must be explicit: Host can choose **Join as Player** or remain **Host only**.
- Host can start only after confirming the effective player count and any overflow handling.
- Host can remove a player from the waiting lobby, close the room, or cancel before the tournament starts.
- Host cannot edit a match result, force a winner, alter a live match, or change tournament rules after start.
- Any moderation/override that affects official results remains an Admin action with the existing audit trail.
- Host can reconnect and recover Host controls after a refresh or temporary disconnect.
- If Host permanently leaves before start, provide a safe Host-transfer path or close the room cleanly. Do not leave an orphaned lobby.

## 4. Waiting Lobby — Before the tournament starts

The lobby is a gathering room, not an active bracket.

### Two distinct entry choices

Every visitor chooses one of these roles:

1. **JOIN AS PLAYER** — joins the competitor roster and consumes one player slot.
2. **JOIN AS SPECTATOR** — enters as a viewer and does not consume a player slot.

A user must not occupy both roles simultaneously. They may switch roles before the Host starts, subject to available capacity.

### Lobby information

Show, without requiring the user to scroll to find the main action:

- Room name and room code (private room code only visible to authorized users).
- Host name and Host status.
- Player count: e.g. `12 / 16 PLAYERS`.
- Spectator count.
- Current state: `WAITING FOR PLAYERS`.
- Rules summary: max card level, deck preparation time, turn timer, match format.
- Primary actions: Join as Player / Join as Spectator / Leave.
- Host-only controls: Start Tournament, Remove Player, Close Room / Cancel.

### Player roster board

Before start, display all competitor slots on a visually rich board inspired by the supplied bracket reference.

- Generate the slots from the selected room capacity.
- Each occupied slot displays the player's avatar and display name.
- Empty slots show `OPEN SLOT`.
- Host is marked with a small `HOST` badge; if Host is not competing, do not show them as a player slot.
- Spectators appear in a separate viewer strip/list and never appear in competitor slots.
- Do **not** assign opponents or show fake matches before the Host starts.
- This is the waiting-room roster board; it must be visually distinct from the actual match bracket.

### Lobby refresh and reconnect

- Lobby roster, counts and state must update for all clients without requiring a manual refresh. Reuse the project's existing polling/realtime pattern; do not add paid infrastructure.
- Rejoining the room after reload or temporary disconnect must restore the user's previous role and room.
- Prevent duplicate player entries and race conditions when the last player slot is claimed.
- A player who leaves before start releases their slot.
- Spectators do not count toward the player capacity.

### Spectator limits

- Lobby spectators and live-match spectators are different contexts.
- Reuse the existing live-room spectator system and its current per-room cap; do not increase it silently.
- For the lobby spectator list/count, inspect current infrastructure and propose a safe cap before implementation if a new cap is needed. Do not make lobby viewers consume competitor slots.

## 5. Start Tournament — Host confirmation

The Host presses **START TOURNAMENT**. Show a confirmation dialog with:

- Number of competitors currently registered.
- Effective bracket size that will be used.
- Any players who will not be included if the registered count is not a supported size.
- Confirmation that the lobby will lock and no new competitors can join.
- Confirmation that settings and roster become immutable after start.

### Effective player count and overflow

The room capacity is a maximum, not a requirement to fill every slot.

- Host may start with any current competitor count that is one of the supported sizes, provided it is at least 4.
- Example: room capacity 16 with 12 competitors → start a 12-player tournament.
- If there are 13 competitors, Host must select a supported effective size (e.g. 12) and confirm which one player is not entering the bracket. Default suggestion: latest joiners are offered first, but Host must see and confirm the exact names.
- Players not selected for the bracket should be offered the option to remain as spectators; they must not be silently deleted.
- If the count is below 4 or cannot be reduced to a supported size, Start is disabled with a clear explanation.
- Once confirmed, lock competitor roster and tournament settings atomically on the server.

The server must validate the final player count; client-side checks are only for UX.

## 6. Random Draw and Bracket generation

Only after Host confirmation does the server create the first round.

- Use cryptographically secure server-side randomness (existing pairing module).
- Generate the bracket from the **actual confirmed competitor list**, not from the room capacity.
- Generate the round's match cards and bye record from the authoritative server result.
- A bye counts as an advancement; show it clearly as `BYE`.
- Never allow the client to choose or alter pairings.
- Persist the draw so reloads and reconnects show the exact same bracket.

### Subsequent rounds

When all matches in the current round have been resolved:

- Advance each match winner.
- Apply the existing bye fairness rule.
- Draw the next round using the existing random-per-round policy.
- Persist the new round and its pairings before displaying it.
- Continue until one Champion remains.

Important: the current tournament design uses **random re-pairing each round**, not a fixed pre-seeded tree. The UI must reflect the real server pairings and must not visually imply a fixed opponent path that the server did not create. If connector lines are shown, they must connect to the actual next-round pairing or be omitted where they would misrepresent the draw.

## 7. Bracket UI — CSS/HTML, not a flattened image

The actual bracket must be rendered as real HTML elements styled with CSS. Do not use a single PNG/JPG as the bracket, and do not bake player names or results into an image.

### Visual direction

- Follow the supplied tournament reference: symmetrical left/right bracket composition with a central championship area.
- Make it unmistakably VAreCrazy: midnight purple / blue-black background, gold title and champion treatment, violet glow, red LIVE status.
- Reuse existing design tokens from `design/dist/tokens.css` and existing character assets where appropriate.
- Use the game's existing typography and visual language; avoid introducing an unrelated esports template.

### Dynamic layout

- Generate bracket columns, match cards, slots and connectors from server data.
- Support every allowed size from 4 through 32.
- The layout must grow/shrink based on actual entrants and rounds, not a hard-coded 16-player image.
- Use CSS Grid / Flexbox and CSS variables for card width, gaps, column spacing and scale.
- CSS pseudo-elements may draw simple connectors, but connectors must match the real pairing data.
- Use horizontal scrolling when the bracket is wider than the viewport. Never shrink names and scores until unreadable.
- Provide **Fit to Screen**, Zoom In and Zoom Out controls (or an equally clear responsive solution). Zoom must not clip cards or corrupt scroll dimensions.
- On portrait mobile, keep the central actions and match information usable; allow horizontal bracket panning.
- On landscape and desktop, show more of the bracket at once.
- Keep touch targets at least the existing 44px design minimum.

### Match card content

Each match card should show:

- Both players' avatars and display names.
- Current match score (especially Bo3, e.g. 1–0).
- Round label and match state.
- Winner highlight in gold.
- `PREPARING`, `LIVE`, `FINISHED`, `WALKOVER` or `BYE` state as appropriate.
- A `WATCH` action only when the match is watchable and spectator capacity allows it.

Never display internal player IDs or card IDs to players.

## 8. Match preparation and battle flow

After draw, each player receives a clear notification that their match is ready.

- Open the existing preparation flow for the relevant match.
- Show the server-authoritative countdown prominently.
- Allow deck editing only within the existing preparation window.
- Validate main deck, Evolution deck, ownership and tournament card restrictions on the server.
- Both players press Ready; start when both are ready, or apply the existing deadline / walkover rules.
- Reuse the current room engine, timer, reconnect and spectator behavior.
- For Bo3, reuse the existing between-game deck window and loser-first rule.
- Players must be able to return to the tournament page and re-enter their same match without creating a duplicate room or losing their seat token.

## 9. Spectator experience

Spectators may join the lobby without taking a player slot.

After start, show:

- Tournament status and current round.
- Number of competitors remaining.
- Live match list with Watch buttons.
- Completed match results.
- Bracket progress and Champion when finished.

Watch must route through the existing room spectator flow. Enforce the existing live-room spectator cap and do not create a parallel spectator implementation.

Spectators cannot edit decks, press Ready, join a match seat, or affect results.

## 10. Champion / end state

When the final match is settled:

- Mark exactly one Champion.
- Show a VAreCrazy Champion presentation: avatar, name, trophy and final result.
- Show Runner-up and the completed bracket.
- Friendly rooms award no Point/Coin and do not create official Hall of Fame or official trophy records.
- Provide a clear `BACK TO TOURNAMENT` / `CLOSE ROOM` action.
- Preserve the final result so participants and spectators can view it after the room ends, according to the existing retention policy.

## 11. State model and security requirements

Map this UX onto the existing tournament states wherever possible. Do not introduce a second state machine without proving it is necessary.

Expected Friendly-room UX states:

1. `WAITING_LOBBY` — room created; players and spectators may enter/leave.
2. `STARTING` — short server-side lock/confirmation transition; prevents concurrent starts and joins.
3. `RUNNING` — bracket and matches are active.
4. `FINISHED` — Champion determined.
5. `CANCELLED` — Host closed/cancelled before start, or Admin cancelled under existing rules.

These are UX labels; map them to existing DB status values if possible.

Security and correctness:

- All role changes, player capacity checks, Host authorization, start confirmation, random pairing, deck validation, match results and advancement are server-authoritative.
- Use transactions/row locks to prevent two users claiming the final slot or two simultaneous Host starts.
- Private room codes must be unpredictable, rate-limited, and stored/compared safely (do not store plaintext if the existing security pattern supports hashing).
- A spectator must never be able to call player-only actions.
- A player must never be able to create a second entry through reload/race conditions.
- A room must not become stuck forever if Host disconnects or a player fails to prepare; reuse existing timeout/walkover logic.
- Keep XSS protections: render untrusted names with safe DOM APIs / existing escaping helpers; never interpolate names into raw HTML.
- Do not leak opponent deck data during preparation.
- Keep audit logging for Admin overrides.

## 12. Implementation boundaries

This is primarily a **Friendly Tournament Lobby + UI/UX redesign**.

Before coding, Claude must:

1. Read this handoff and the approved 2026-12-15 tournament design.
2. Audit current Friendly room endpoints, schema, role handling, host membership, room-code behavior, spectator support, polling and UI.
3. Produce a short gap analysis: already implemented / needs UI only / needs server change / needs migration.
4. Identify whether lobby spectator persistence needs a new table or can safely use existing infrastructure.
5. Propose the smallest safe implementation plan and list any schema/API changes before making them.
6. Preserve Official Tournament behavior.
7. Implement on a dedicated feature branch from the correct current base; do not merge or deploy until Toon explicitly approves.
8. Send a preview link and test evidence before requesting approval.

Do not rewrite the tournament backend wholesale. Do not duplicate pairing, deck validation, room creation, settle, prize or spectator logic.

### Explicit non-goals

- No new Game Engine.
- No new battle rules.
- No changes to normal PvP rewards.
- No changes to HP/ATK or card balance.
- No paid realtime infrastructure.
- No fixed seeded bracket if it conflicts with the existing random-per-round rule.
- No official prizes or Hall of Fame for Friendly rooms.
- No deployment or merge without owner approval.

## 13. Required tests / acceptance criteria

### Lobby
- Host can create a room with every supported capacity and existing settings.
- Host can remain Host-only or explicitly join as a competitor.
- Player can join, leave, reconnect and switch to spectator before start.
- Spectator can join without consuming a player slot.
- Two users racing for the final slot cannot exceed capacity.
- Roster/count updates for all connected clients.
- Private room access requires a valid code; public listing does not leak private codes.
- Host can remove a competitor before start; removed competitor can remain/return as spectator if permitted.
- Host disconnect/reconnect does not lose ownership; orphan behavior is defined and tested.

### Start / pairing
- Start is rejected below 4.
- Start accepts actual counts in the supported-size list, even if below room capacity.
- Unsupported count requires explicit Host selection/removal to a supported size; no silent removal.
- Start locks lobby atomically; no late competitor can enter.
- Server draws each player exactly once in the first round.
- Pairings are random and persisted; client cannot influence them.
- Bye fairness rule is preserved.
- Reload does not redraw or duplicate matches.

### Bracket
- Correct rendering for all supported counts: 4, 6, 8, 10, 12, 16, 18, 24, 32.
- Names, scores, states and winners match server data.
- Responsive portrait, landscape and desktop.
- Horizontal pan and zoom/fit controls work without clipping or unreadable text.
- Connectors never imply incorrect fixed paths under random re-pairing.

### Battle / spectator / finish
- Deck window and Ready use server time.
- Invalid/banned/over-level deck is rejected through every path.
- Existing room reconnect returns the same match and seat token.
- Existing spectator cap is enforced.
- Bo1/Bo3, walkover, disconnect and winner advancement work as specified.
- Friendly match settlement does not pay PvP Point, Tournament Point/Coin, or official trophy.
- Exactly one Champion is recorded.
- XSS/CSP regression tests and existing tournament tests pass.

## 14. Owner decisions captured in this handoff

These are the requested product behaviors:

- Host creates a room and chooses player capacity/settings.
- Players gather in a lobby before the competition.
- Each visitor chooses Player or Spectator.
- Player names appear in the pre-start roster board.
- Host decides when to start.
- Server randomizes pairings at start.
- Players edit decks for the configured time before their match.
- Winners advance until one Champion remains.
- The bracket is dynamic HTML/CSS styled like the supplied reference and VAreCrazy game theme.

Where implementation details remain open (for example, lobby spectator cap or Host transfer policy), Claude must report the current architecture and recommend the smallest safe choice rather than silently inventing a behavior.
