# Story Mode (Follow You) — design (DRAFT, awaiting owner approval)

Owner: Toon. Source story: owner's handoff "FOLLOW YOU – Story & Game Development Handoff" (2026-12-10). Reference feel: Yu-Gi-Oh! Forbidden Memories (PS1): read story -> pick a duel -> duel -> reward -> story continues.

## Intent
A single-player campaign in `/play`. Card Battle stays the core; the story motivates the duels. Players use their OWN decks, so the mode also pushes deck building. First story: Follow You. More stories (other characters) will be added later, so the code must not hard-wire "Follow You".

## Goals
- Lobby button -> story select (only Follow You for now) -> visual-novel style scenes -> duels with the player's own deck.
- 5 collectible quest items (PK: BALL VRCZ Tumbler, Guide ten: TOON VRCZ Shirt, LALAPING: NU VRCZ Ball, BOBO: ADD VRCZ Hat, ASUNA: Relic Stand). Free order. Item is given on the FIRST win only. 5/5 unlocks the next chapter (assemble on Relic Stand, call Copter back, rematch GOD WA).
- Opening duel vs GOD WA (story forces the outcome after the win: poison, Copter sent away). Final duel vs GOD WA later (chapter 2, content not written yet).
- Losing: leave, rebuild deck, retry; no penalty.
- Points: each duel win pays 10 Point, repeatable (rematches allowed), max 100 Point per Bangkok day from Story Mode in total.

## Non-goals
- No effect of items on card battles (items are story keys only).
- No story text after "Copter called back" (owner has not written it); the chapter-2 scene list ships as a stub.
- No dating-sim mechanics beyond dialogue (ASUNA scenes are normal dialogue + duel).
- No new card-battle rules.

## Anti-goals (would make it a failure)
- Player can fake a win to farm Points (see Approach, server-side duels).
- Story order forced on the player (free choice of the 5 targets is a hard rule from the owner).
- ASUNA's secret revealed before the scripted event; Guide ten renamed back to 1GOKU; items/rewards changed.
- Card Battle turned into a minor system.

## Approaches considered
- A: everything in DB + Admin story editor. Most flexible, biggest build, needs migrations and an editor UI before any story exists.
- B: story script file in repo, duel in the browser like bot games. Fast, but the browser can fake a win, so Points would be farmable.
- C (CHOSEN by owner): script as a JSON file in the repo (`db/story/follow-you.json`, versioned, can later be imported into an Admin editor), progress and duels on the server.

## Design (approach C)
1. **Script**: `db/story/<story-id>.json`: `{id, title, art, chapters:[{id, unlock, scenes:[...]}]}`. Scene kinds: `dialogue` (speaker, text lines, background/portrait art paths), `choice_hub` (list of targets, each target = scene chain + duel), `duel` (enemy id, enemy deck, forced result flags such as "story continues even if player wins"), `give_item`, `end_chapter`. Art are plain paths under `/assets/story/...`; missing art falls back to a placeholder so GPT-made images can be dropped in later.
2. **Server duel (anti-cheat)**: new `story_matches` table (player, story, duel id, game state json, status). API: start duel (player's chosen valid deck, checked like PvP deck validation) -> server creates the game with the engine, plays the bot's turns itself with `botPick`, returns the game view; the player sends actions like in online rooms. Result is decided only on the server. Enemy decks are defined in the script (card ids + counts), difficulty per duel.
3. **Progress**: `story_progress` (player, story, items collected, chapter, scene pointer, first-win flags), plus `story_daily` (player, Bangkok day, points paid) or ledger-based cap using `economy_ledger` kind `story`. Points: only when the server marks the duel won; ledger entry per win; payout = min(10, 100 - paid today).
4. **Client**: Story button in lobby (portrait + landscape), story select, scene renderer (background, portrait, text box, tap to continue), duel screen reuses the existing battle UI (first-person POV art is owner's visual direction, applied when art exists), item collection screen. Thai UI strings, card names not ids.
5. **Preview/deploy**: each step on its own branch with a preview link; production needs migrations + edge deploy, only on the owner's "Deploy".

## Left to the builder (my calls, owner may change)
- Enemy deck contents and difficulty per target: built from each character's own cards + signature spells, tuned with the existing bot sim; owner approves them.
- Duel abandon (closing the app) = counts as a loss, no points.
- Replaying a duel is allowed; the item is not given twice.
- Placeholder dialogue written from the handoff outline; owner rewrites the real script later (it is a JSON file).

## Open items for the owner
- Real dialogue text and the chapter-2 story (after Copter returns).
- Images (backgrounds, portraits) from GPT; naming/size convention proposed at build time.
