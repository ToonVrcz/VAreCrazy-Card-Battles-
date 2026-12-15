# Tournament system — design (approved by the owner 2026-12-15; implemented and deployed with the switch OFF)

Owner: Toon. Date: 2026-12-15. Implemented; see the addendum at the end for the owner requests made after approval.

## Intent
Let the owner run live, scheduled elimination tournaments for his community (the arena art already says "VAreCrazy LIVE TOURNAMENT"): players register, check in, get a bracket, play their matches in the existing online rooms, the public watches (Discord / stream), winners get Point / Coin prizes and a trophy on the profile.

## Decisions already made by the owner (2026-12-15)
- Player counts the owner can choose when creating a tournament: **4, 6, 8, 10, 12, 16, 18, 24, 32** (minimum 4).
- Draws are random (no ranking seeding); an odd player out gets a bye (see Pairing and rounds).
- Rounds are one game; **semi-finals and the final are best of 3** (first to 2).
- Only the **admin creates** tournaments (players cannot).
- Owner accepted my proposed defaults for everything else below ("ตามนั้น"). Items marked *(my call)* are my proposals inside that approval.
- **Round 2 of decisions (owner, 2026-12-15 16:06):**
  1. Every match has a **deck-editing time** before it starts; a default value, and the admin can change it per tournament.
  2. Registration and pairing follow the **number of players and the remainder**: when a round has an odd player out, that player **wins by bye and meets the others in the next round**. Everything is random. (This replaces my earlier play-in idea; see Bracket.)
  3. The admin can **limit which cards may be used** in a tournament, e.g. forbid Lv.99 or Lv.70 cards, so that strong cards do not create inequality.

## Goals
- Admin creates a tournament in the Admin CMS, opens registration, starts it, and can fix problems by hand (remove, disqualify, set a result, cancel).
- Players: see the list, register / withdraw, check in, see the bracket, tap one button to go to their match, watch other matches.
- Matches run on the **existing room engine** (same rules, 90 s turn timer, 3 timeouts = loss, absent > 2 min = loss, resign), so no new game rules.
- Prizes paid exactly once, with an audit trail in `economy_ledger`.
- Works in portrait and landscape with the same functions; no button a player needs requires scrolling.

## Non-goals (this version)
- Swiss, round robin, double elimination, a fixed pre-drawn bracket tree, seasons / leagues, entry fees, Discord notifications, push or e-mail reminders while the page is closed, replays, player-created tournaments, ranking-based seeding.
- Card wagering of any kind (owner rejected it before).
- Realtime push: polling is enough (the game already polls every 1.5 s).

## Anti-goals (would make this a failure)
- Tournament results paying normal PvP Point (inflation) or being farmable by two friends.
- A match that can get stuck forever (a missing player must never block the bracket).
- A banned or over-level card getting into a tournament game by any path (editor, check-in, auto-filled Evolution deck, room creation).
- Anything that adds paid infrastructure cost.

## Rules
- Registration needs an existing player profile (the guest profile with a secret key). One entry per profile. Admin may remove an entry before the start.
- **Decks are checked at check-in and can be changed before every match** (owner round 2). At check-in the main deck + Evolution deck are validated with the online-room checks (legal 40-card main deck, owned Evolution forms) **plus the tournament's card limits** (see Card limits) and saved on the entry. In each match's preparation window (below) the player may swap decks; the server validates every change the same way, and the deck that is saved when the window closes is the one played. An entry whose deck becomes illegal later (card removed, limits changed) is flagged for the admin, and the room is never started with an unchecked deck.
- **Check-in window**: opens when the admin opens check-in, closes when the admin presses Start. Registered players who did not check in are dropped at Start. If fewer than 4 players checked in, Start is refused. If the count is not an allowed size (e.g. 14), the admin picks the allowed size at or below it; the extra players are removed by the admin (shown a list, last to check in first by default).
- **Preparation window (deck time) before every match**: when a match becomes playable, both players get a window to **change their deck and press Ready**. Default **5 minutes**, admin range **1 to 15 minutes** per tournament (field `prepSeconds`, default 300). The game starts as soon as both pressed Ready; otherwise when the window ends. A player who is not ready when it ends loses by walkover; if neither is ready, the player who checked in first advances (admin can override). The window starts only when both players are known (rounds are not synchronised: a quick pair does not wait for slow ones). A match runs through the existing room timers once started.
- **Best of 3** *(my call)*: the loser of the previous game goes first in the next game (the room's random first player is overridden). Between games there is a **short deck window** (field `betweenGameSeconds`, default 60 s, admin range 15 s to 5 min, 0 = no change allowed) where both players may change their deck again and press Ready; it ends the same way as the preparation window but a missing player forfeits only the next game. Then the next game starts automatically in the same room (no rematch accept, no new room).
- No draws exist in the engine (a game ends with a winner or a forfeit). The builder must confirm this; if a drawn state is found, the game is replayed.
- Semi-final losers are both 3rd/4th (no third-place match). In a 4-player tournament the rounds are semi-final + final (both Bo3).
- Spectating: tournament rooms are public rooms, so the existing spectator system (max 10 per room) works; the bracket page has a "Watch" button on every live match.

## Pairing and rounds (random, per round, with byes for the remainder)
Owner's rule: pair by player count; the **remainder (the odd player out) wins by bye and meets the others in the next round**; everything random.
- At Start the server shuffles the checked-in players (`crypto.randomInt`) and pairs them: players 1+2, 3+4 and so on. With an odd number, one player is left over and gets a **bye** (counted as a win, no game played).
- When **every match of a round is finished**, the winners plus the bye player go into the next round and are shuffled and paired again the same way. This repeats until one player is left. The bracket is therefore drawn **one round at a time**; the page shows finished rounds and the current round, and "next round: random draw".
- **A player never gets a second bye while someone who has not had one is available** (the bye goes to a random player among those with no bye yet), so the remainder rule is fair. In a round with an even number of players there is no bye.
- Number of rounds is always `ceil(log2(players))`:

| players | round sizes (players in each round) | rounds |
|---|---|---|
| 4 | 4, 2 | 2 |
| 6 | 6, 3 (1 bye), 2 | 3 |
| 8 | 8, 4, 2 | 3 |
| 10 | 10, 5 (1 bye), 3 (1 bye), 2 | 4 |
| 12 | 12, 6, 3 (1 bye), 2 | 4 |
| 16 | 16, 8, 4, 2 | 4 |
| 18 | 18, 9 (1 bye), 5 (1 bye), 3 (1 bye), 2 | 5 |
| 24 | 24, 12, 6, 3 (1 bye), 2 | 5 |
| 32 | 32, 16, 8, 4, 2 | 5 |

  (Sizes 6/10/12/18/24 therefore need no play-in round; the idea in the first draft is dropped.)
- Best-of: the **last two rounds** are Bo3 (the round with 3 or 4 players and the final); every earlier round is Bo1.
- If a player is removed / disqualified / walks over during a round, the pairing of the *next* round simply uses whoever is left; nothing in the structure has to be rebuilt. A removed player's opponent advances.
- Benefit of drawing per round: no fixed tree to keep consistent, and a late dropout cannot break the bracket.

## Time-running-out warnings (owner round 3)
Both windows (preparation before a match, and between Bo3 games) show warnings so nobody loses by walkover without noticing.
- **Countdown** is always visible on the preparation screen and in the big button on the tournament page ("เหลือ 02:30").
- **Warning steps** at **2 minutes**, **1 minute** and **30 seconds** left (for short windows only the steps that still fit; a window of 60 s or less gets 30 s and 10 s). Each step shows: a banner on the preparation screen that turns red from 30 s, a short vibration on phones (where the browser allows it), and a short sound (muted by the device's silent mode; a mute toggle is remembered per browser). The banner says exactly what is missing: "ยังไม่ได้กด Ready" or "เด็คยังไม่ผ่านกติกา".
- **Anywhere in the game**: a player who is on another page (lobby, collection, shop) while their window is running gets a **sticky bar at the top** with the countdown and a "ไปที่แมตช์" button, on every page, portrait and landscape. It appears the moment the match becomes playable ("แมตช์ของคุณพร้อมแล้ว") and again at the warning steps.
- **Out of the page** (tab closed / phone locked): a web push or e-mail would need new infrastructure and permissions, so it is **not in this version**. The tournament page and the admin page show who has not pressed Ready, so the admin can message players on Discord. This is listed in "Later".
- **Admin view**: the admin panel shows every running window with its countdown and who is not ready yet, with an **extend time (+1 / +3 minutes)** button for a single match, because real events always have a player with a connection problem.
- Server is the clock: warnings are computed from `prep_deadline` returned by the server (client only displays), and a short grace of 5 s after the deadline is applied so a press sent just in time is not lost.
- Timer text and steps are fixed in code (not admin-configurable) in this version.

## Card limits (owner round 2)
Goal: no inequality from very high-level cards. In this game the main deck holds only Lv.15 characters and non-character cards; **evolved forms (Lv.40, Lv.70, Lv.99) live in the Evolution deck**, so the limit mostly applies there.
- Per tournament the admin sets `cardRules` in `config`:
  - `maxLevel`: highest card level allowed (choices come from the levels that exist in the card pool: 15, 40, 70, 99; **default 40**, i.e. Lv.70 and Lv.99 forbidden). 15 means no evolved forms at all.
  - `banned`: an optional list of single cards that are forbidden (by card id in the data, shown by card name in the UI).
  - `maxEvoCards` (optional, 0 to the game's limit of 15): a smaller Evolution deck limit.
- One new function `validateTournamentDeck(main, evo, byId, owned, cardRules)` wraps the existing `validateDeck` / `validateEvoDeck` and adds these checks; it is the only place that knows the rule. It runs at registration/check-in, on every deck change, and again when the room is created. Error messages name the card and the rule, in Thai ("Lv.99 ใช้ในทัวร์นาเมนต์นี้ไม่ได้").
- **No auto-filled deck**: the normal room start rebuilds an empty or invalid Evolution deck automatically from "every owned form". Tournament rooms never use that fallback (it could bring in a banned form): the server passes the validated decks only, and an empty Evolution deck stays empty.
- The player's deck editor shows the limits on a tournament banner and marks forbidden cards in red, so nobody finds out only at check-in.
- Limits are fixed when the tournament starts (admin cannot change them while it is running).

## Data model (migration, next free number; at the time of writing 082)
All tables have RLS enabled like the other tables; all access goes through the server.
- `tournaments(id uuid pk, name text, status text, size int, config jsonb, created_by, created_at, started_at, finished_at, champion_player_id)`; status: `draft` -> `registration` -> `checkin` -> `running` -> `finished` | `cancelled`. `config` holds prizes (`first`, `second`, `semi`, `participation`: each `{points, coin}`), turn seconds, `prepSeconds` (deck time per match, default 300), `betweenGameSeconds` (default 60), `cardRules` (`maxLevel` default 40, `banned`, `maxEvoCards`), free-text rules text, planned start time (informational), and `bestOfLastTwo`.
- `tournament_entries(tournament_id, player_id, registered_at, checked_in_at, deck jsonb, evo jsonb, had_bye bool, status, final_place)` pk `(tournament_id, player_id)`; status: `registered|checked_in|active|eliminated|removed|dq|winner`.
- `tournament_matches(id uuid pk, tournament_id, round int, slot int, best_of int, p0, p1 (p1 is null for a bye), status, wins int[2], games jsonb, room_code, prep_deadline, winner_player_id, result_reason)`; rows of a round are created when the previous round is complete; status: `prep|playing|done`; `result_reason`: `played|walkover|dq|admin|bye`.
- `tournament_prizes(tournament_id, player_id, place, points, coin, paid_at)` pk `(tournament_id, player_id)`: the primary key makes a second payout impossible. The ledger rows use `kind='tournament'`, `ref='<tournament id>'`.
- `feature_flags` row `tournament` (default OFF), same pattern as Story Mode: while OFF only a browser that opened `/play?tournament=1` sees the entry point.
- Profile trophy: derived from `tournament_prizes` where `place = 1` (no new column).

## Server (`src/server/tournament.ts`, pure bracket code in `src/engine`-style module so it is unit-testable)
- `pairing.ts` (pure): `pairRound(playerIds, hadBye, rng) -> { matches, byePlayer }`, `roundCount(n)`, `bestOfFor(round, rounds)`. It holds the whole pairing and bye rule, so it is unit-tested alone for every allowed size.
- Player endpoints (player key like the rest of `/api/play`): list, detail (bracket + my status), register, withdraw, check-in (validates decks), set-deck (change my deck while my match is in its preparation window; validated with `validateTournamentDeck`), my-match (returns the room code + seat token for the current game of my playable match; idempotent so a reload gets the same seat), ready.
- Admin endpoints (same permission check as the other admin routes): create / edit while draft, open registration, open check-in, start, remove entry, disqualify, set match result, cancel, list entries with deck-valid flag.
- **Room hook**: a tournament room is created by the server (not by a player) with `is_public = true`, both seats pre-assigned, both decks from the entries, `meta.tournament = { tid, matchId, game }`. `Rooms.settle` gets one more branch next to the campaign branch: tournament games call `settleTournament` and **skip PvP rewards and `pvp_matches`** (like story duels), so tournaments never pay Point per match. When a game ends, `settleTournament` records it on the match, starts the next game of a Bo3 in the same room, or finishes the match and advances the winner.
- **No cron**: progress is processed lazily, like room timers: every tournament poll / match call runs `tick(tournamentId)` which applies expired preparation windows (walkovers), draws the next round when the current one is complete, and finishes the tournament when the final is done. A tournament with nobody polling is by definition idle, so nothing is lost. The admin page also ticks.
- **Prizes**: when the final is decided, `payPrizes` runs in the same transaction as the final result: 1st, 2nd, semi-finalists (3rd/4th), participation (everyone who checked in and played at least one match, if configured). Idempotent through `tournament_prizes`.
- Concurrency: every state change locks the match row (`SELECT ... FOR UPDATE`) inside a transaction, same as rooms.

## Screens (portrait and landscape expose the same functions)
- Lobby: a **Tournament** button (only visible with the feature ON). If the player has a playable match, the button shows a "Your match" badge.
- List page: cards for Live / Upcoming / Finished (name, size, status, time, prize preview).
- Detail page, sticky top area (no scrolling needed for the key action): name, status, one big action button that changes with state: **Register** / **Check in** / **Go to my match** / **Watch** / **Withdraw**. Under it: prizes, rules text, then the bracket.
- Bracket view: columns = rounds drawn so far (the next round shows "random draw when this round ends"), horizontally pannable, my path highlighted, each live match has a Watch button; finished matches show the score (e.g. 2-1); bye players are marked "BYE".
- **Match preparation screen** (opens from the big button): countdown of the deck window with the warning banner (see Time-running-out warnings), my deck summary with an **Edit deck** button (the normal deck editor with the tournament's card limits and a red mark on forbidden cards), opponent name, and a **Ready** button. No scrolling needed to reach Ready or Edit deck.
- After a tournament game ends the normal result screen shows plus "Back to tournament" and the Bo3 score; no Point reward line.
- Admin CMS tab "Tournaments": create form (name, size from the allowed list, prizes, turn seconds, **deck time per match and between games, card limits (highest level, banned cards, Evolution deck size)**, rules text), then a control panel with the state buttons and the entry / match lists with the override actions.

Text sketch of the detail page (portrait):

```
[ ‹ ]  VAreCrazy Cup #1        LIVE
[ ======= GO TO MY MATCH ======= ]
Round 2 · you vs NU · Bo1
Prizes: 🥇 500P+10C  🥈 300P  🥉 150P
Rules text ...
Bracket  R1 | R2 | Semi | Final   (swipe)
```

## Approaches considered
- A (chosen, owner: "ตามนั้น"): admin-created, bracket generated at Start, matches on the existing rooms through a server hook, lazy ticking. Reuses spectators, timers, decks, ledger; no new infrastructure.
- B: players create tournaments themselves. Needs moderation, abuse and anti-collusion work first; deferred.
- C: a separate match engine for tournaments. Duplicates the room code and its bugs; rejected.
- Timing alternative: a scheduled job (pg_cron / Supabase scheduled function) to advance rounds and auto-start at the planned time. Rejected for now (extra moving part, possible cost, one more thing to fail during a live event); the admin presses Start and polling does the rest.

## Build plan (each step on its own branch with a preview link; no deploy until the owner says "Deploy")
1. `pairing.ts` + `validateTournamentDeck` with unit tests for all nine sizes and the card limits, then migration + admin create / registration / check-in / start API with tests (PGlite).
2. Player screens: list, detail, register / check-in, bracket view (portrait + landscape).
3. Match flow: room hook, `settleTournament`, Bo3 auto-next-game with loser-first, walkovers via `tick`, my-match endpoint, Watch buttons.
4. Prizes, trophy on the profile, admin overrides (remove / DQ / set result / cancel).
5. End-to-end test with bots in a local run (8 and 6 players), preview link, then the owner's decision.

## Tests
Unit: for N in {4,6,8,10,12,16,18,24,32} the round sizes match the table, each round has at most one bye, nobody gets a second bye while someone has none, every player appears exactly once per round, and round count is `ceil(log2 N)`. Warning steps: the list of steps for windows of 300 s, 60 s and 15 s; deadline grace of 5 s; admin extend moves the deadline. Card limits: Lv.99 and Lv.70 rejected with the default, a banned card rejected, an empty Evolution deck stays empty (no auto-fill). Integration (PGlite): registration limits, deck change allowed in the preparation window and refused after it, between-game deck window, duplicate entry refused, check-in rejects an illegal deck, Start refuses < 4, a full 6-player run to the final, walkover, Bo3 loser-first, prizes paid once even if `payPrizes` is called twice, tournament game never writes `pvp_matches` or PvP Point. The four XSS / CSP test files must keep passing.

## Risks and open points (the builder decides unless noted)
- A deck window lets a player see nothing about the opponent's deck (the opponent's deck is never sent during preparation), so changing the deck cannot be used to counter-pick. Decks are shown only after the game starts, like normal rooms.
- Two accounts of one person can still collude or farm prizes (guest profiles are free). Mitigation in this version: admin sees the entry list and can remove / DQ before and during; prizes are admin-chosen and small. Stronger identity waits for the Universe connection.
- A disconnect during a Bo3 uses the existing room rules (2 min absent = loss of that game); the reconnect path is `my-match`, which returns the same seat token.
- The lazy-tick design means a stuck match only resolves when someone polls; players of that match poll, and the admin page polls, so this is acceptable. Revisit if real events show otherwise.
- Trophy art (a small icon / title banner) needs an asset request to Ball (ChatGPT); this version ships with a plain text + emoji trophy.
- Prize amounts, planned dates and rules text are entered per tournament in the Admin; there are no hard-coded numbers.

## Addendum 2026-12-15 (owner requests after approval) — implemented, deployed with the switch OFF
- **Entrance:** a button at the top of the Ranking page; under it a hall of fame (places 1-3 of each Season, finished official events, newest 20).
- **Friendly rooms:** any player creates one (name, size, card level, prep window), no prizes and no trophy; it is a waiting lobby (kind `friendly`, status `checkin`); the host starts only when the room is full and everyone pressed Ready; the host cancels instead of withdrawing; one open room per host, at most 100 open rooms. Admin events stay `official` with prizes and a `season` label.
- **Information before creating a room:** rounds, matches per round, byes, Bo1/Bo3, matches per player and an estimated time (assumed 8 min per game); the same box is shown in the waiting room.
- **Bracket table:** all rounds as columns (World Cup style); undrawn rounds show placeholders. Players who finished can watch live matches from a list (public rooms).
