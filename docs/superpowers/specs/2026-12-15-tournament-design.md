# Tournament system — design (DRAFT, awaiting owner approval)

Owner: Toon. Date: 2026-12-15. Nothing is built yet; this document is what the owner approves before any code.

## Intent
Let the owner run live, scheduled elimination tournaments for his community (the arena art already says "VAreCrazy LIVE TOURNAMENT"): players register, check in, get a bracket, play their matches in the existing online rooms, the public watches (Discord / stream), winners get Point / Coin prizes and a trophy on the profile.

## Decisions already made by the owner (2026-12-15)
- Player counts the owner can choose when creating a tournament: **4, 6, 8, 10, 12, 16, 18, 24, 32** (minimum 4).
- Odd sizes use a **play-in round** (see Bracket). Bracket is random (no ranking seeding); who gets a bye is random.
- Rounds are one game; **semi-finals and the final are best of 3** (first to 2).
- Only the **admin creates** tournaments (players cannot).
- Owner accepted my proposed defaults for everything else below ("ตามนั้น"). Items marked *(my call)* are my proposals inside that approval.

## Goals
- Admin creates a tournament in the Admin CMS, opens registration, starts it, and can fix problems by hand (remove, disqualify, set a result, cancel).
- Players: see the list, register / withdraw, check in, see the bracket, tap one button to go to their match, watch other matches.
- Matches run on the **existing room engine** (same rules, 90 s turn timer, 3 timeouts = loss, absent > 2 min = loss, resign), so no new game rules.
- Prizes paid exactly once, with an audit trail in `economy_ledger`.
- Works in portrait and landscape with the same functions; no button a player needs requires scrolling.

## Non-goals (this version)
- Swiss, round robin, double elimination, seasons / leagues, entry fees, Discord notifications, replays, player-created tournaments, ranking-based seeding.
- Card wagering of any kind (owner rejected it before).
- Realtime push: polling is enough (the game already polls every 1.5 s).

## Anti-goals (would make this a failure)
- Tournament results paying normal PvP Point (inflation) or being farmable by two friends.
- A match that can get stuck forever (a missing player must never block the bracket).
- A deck being changed after check-in.
- Anything that adds paid infrastructure cost.

## Rules
- Registration needs an existing player profile (the guest profile with a secret key). One entry per profile. Admin may remove an entry before the start.
- **Decks are locked at check-in**: main deck + Evolution deck are validated with the same checks as online rooms (`checkDecks`: legal 40-card main deck, owned Evolution forms) and stored as a snapshot on the entry. If a deck becomes invalid later (e.g. a card removed), the entry is flagged and the admin sees it.
- **Check-in window**: opens when the admin opens check-in, closes when the admin presses Start. Registered players who did not check in are dropped at Start. If fewer than 4 players checked in, Start is refused. If the count is not an allowed size (e.g. 14), the admin picks the allowed size at or below it; the extra players are removed by the admin (shown a list, last to check in first by default).
- **Match start window** *(my call)*: when a match becomes playable both players get 5 minutes to press Ready. A player who is not ready in time loses by walkover; if neither is ready, the player who checked in first advances (admin can override). A match runs through the existing room timers once started.
- **Best of 3** *(my call)*: the loser of the previous game goes first in the next game (the room's random first player is overridden). Same decks every game. Between games there is a 15 s pause and the next game starts automatically (no rematch accept, no new room).
- No draws exist in the engine (a game ends with a winner or a forfeit). The builder must confirm this; if a drawn state is found, the game is replayed.
- Semi-final losers are both 3rd/4th (no third-place match). In a 4-player tournament the rounds are semi-final + final (both Bo3).
- Spectating: tournament rooms are public rooms, so the existing spectator system (max 10 per room) works; the bracket page has a "Watch" button on every live match.

## Bracket
Let N = players, P = largest power of two <= N.
- N == P (4, 8, 16, 32): no play-in.
- Otherwise there are `N - P` **play-in matches** (so `2(N-P)` players play them), and the other `2P - N` players get a **bye**. Winners + byes = P players enter a normal bracket.

| N | play-in matches (players) | byes | field after play-in | rounds in total |
|---|---|---|---|---|
| 4 | 0 | 0 | 4 | 2 |
| 6 | 2 (4) | 2 | 4 | 3 |
| 8 | 0 | 0 | 8 | 3 |
| 10 | 2 (4) | 6 | 8 | 4 |
| 12 | 4 (8) | 4 | 8 | 4 |
| 16 | 0 | 0 | 16 | 4 |
| 18 | 2 (4) | 14 | 16 | 5 |
| 24 | 8 (16) | 8 | 16 | 5 |
| 32 | 0 | 0 | 32 | 5 |

Random draw once at Start: shuffle the players (server-side, `crypto.randomInt`), the first `2(N-P)` play the play-in, the rest get byes, and play-in winners are slotted into the main bracket by a second random draw. The whole tree (all matches, who feeds which slot) is created at Start, so the bracket page can show future rounds as "TBD". A match becomes playable as soon as both of its players are known (rounds are not synchronised: a fast pair does not wait for slow ones).

Best-of: the last two rounds (semi-final, final) are Bo3; everything earlier, including play-in, is Bo1.

## Data model (migration, next free number; at the time of writing 082)
All tables have RLS enabled like the other tables; all access goes through the server.
- `tournaments(id uuid pk, name text, status text, size int, config jsonb, created_by, created_at, started_at, finished_at, champion_player_id)`; status: `draft` -> `registration` -> `checkin` -> `running` -> `finished` | `cancelled`. `config` holds prizes (`first`, `second`, `semi`, `participation`: each `{points, coin}`), turn seconds, free-text rules text, planned start time (informational), and `bestOfLastTwo`.
- `tournament_entries(tournament_id, player_id, registered_at, checked_in_at, deck jsonb, evo jsonb, seed, status, final_place)` pk `(tournament_id, player_id)`; status: `registered|checked_in|active|eliminated|removed|dq|winner`.
- `tournament_matches(id uuid pk, tournament_id, round int, slot int, best_of int, p0, p1 (nullable player ids), p0_from / p1_from (match id or 'bye'), next_match, next_slot, status, wins int[2], games jsonb, room_code, ready_deadline, winner_player_id, result_reason)`; status: `pending|ready|playing|done`; `result_reason`: `played|walkover|dq|admin`.
- `tournament_prizes(tournament_id, player_id, place, points, coin, paid_at)` pk `(tournament_id, player_id)`: the primary key makes a second payout impossible. The ledger rows use `kind='tournament'`, `ref='<tournament id>'`.
- `feature_flags` row `tournament` (default OFF), same pattern as Story Mode: while OFF only a browser that opened `/play?tournament=1` sees the entry point.
- Profile trophy: derived from `tournament_prizes` where `place = 1` (no new column).

## Server (`src/server/tournament.ts`, pure bracket code in `src/engine`-style module so it is unit-testable)
- `bracket.ts` (pure): `buildBracket(playerIds, rng) -> matches[]`, `advance(matches, matchId, winner)`. Only this module knows the shape of the tree.
- Player endpoints (player key like the rest of `/api/play`): list, detail (bracket + my status), register, withdraw, check-in (validates decks), my-match (returns the room code + seat token for the current game of my playable match; idempotent so a reload gets the same seat), ready.
- Admin endpoints (same permission check as the other admin routes): create / edit while draft, open registration, open check-in, start, remove entry, disqualify, set match result, cancel, list entries with deck-valid flag.
- **Room hook**: a tournament room is created by the server (not by a player) with `is_public = true`, both seats pre-assigned, both decks from the entries, `meta.tournament = { tid, matchId, game }`. `Rooms.settle` gets one more branch next to the campaign branch: tournament games call `settleTournament` and **skip PvP rewards and `pvp_matches`** (like story duels), so tournaments never pay Point per match. When a game ends, `settleTournament` records it on the match, starts the next game of a Bo3 in the same room, or finishes the match and advances the winner.
- **No cron**: progress is processed lazily, like room timers: every tournament poll / match call runs `tick(tournamentId)` which applies expired ready windows (walkovers), and finishes the tournament when the final is done. A tournament with nobody polling is by definition idle, so nothing is lost. The admin page also ticks.
- **Prizes**: when the final is decided, `payPrizes` runs in the same transaction as the final result: 1st, 2nd, semi-finalists (3rd/4th), participation (everyone who checked in and played at least one match, if configured). Idempotent through `tournament_prizes`.
- Concurrency: every state change locks the match row (`SELECT ... FOR UPDATE`) inside a transaction, same as rooms.

## Screens (portrait and landscape expose the same functions)
- Lobby: a **Tournament** button (only visible with the feature ON). If the player has a playable match, the button shows a "Your match" badge.
- List page: cards for Live / Upcoming / Finished (name, size, status, time, prize preview).
- Detail page, sticky top area (no scrolling needed for the key action): name, status, one big action button that changes with state: **Register** / **Check in** / **Go to my match** / **Watch** / **Withdraw**. Under it: prizes, rules text, then the bracket.
- Bracket view: columns = rounds, horizontally pannable, my path highlighted, each live match has a Watch button; finished matches show the score (e.g. 2-1).
- After a tournament game ends the normal result screen shows plus "Back to tournament" and the Bo3 score; no Point reward line.
- Admin CMS tab "Tournaments": create form (name, size from the allowed list, prizes, turn seconds, rules text), then a control panel with the state buttons and the entry / match lists with the override actions.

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
1. `bracket.ts` + unit tests for all nine sizes (byes, play-in, tree wiring, advance, Bo3 scoring), then migration + admin create / registration / check-in / start API with tests (PGlite).
2. Player screens: list, detail, register / check-in, bracket view (portrait + landscape).
3. Match flow: room hook, `settleTournament`, Bo3 auto-next-game with loser-first, walkovers via `tick`, my-match endpoint, Watch buttons.
4. Prizes, trophy on the profile, admin overrides (remove / DQ / set result / cancel).
5. End-to-end test with bots in a local run (8 and 6 players), preview link, then the owner's decision.

## Tests
Unit: bracket shapes and byes for N in {4,6,8,10,12,16,18,24,32}; every player appears exactly once in round 1; advance fills the right slot. Integration (PGlite): registration limits, duplicate entry refused, check-in rejects an illegal deck, Start refuses < 4, a full 6-player run to the final, walkover, Bo3 loser-first, prizes paid once even if `payPrizes` is called twice, tournament game never writes `pvp_matches` or PvP Point. The four XSS / CSP test files must keep passing.

## Risks and open points (the builder decides unless noted)
- Two accounts of one person can still collude or farm prizes (guest profiles are free). Mitigation in this version: admin sees the entry list and can remove / DQ before and during; prizes are admin-chosen and small. Stronger identity waits for the Universe connection.
- A disconnect during a Bo3 uses the existing room rules (2 min absent = loss of that game); the reconnect path is `my-match`, which returns the same seat token.
- The lazy-tick design means a stuck match only resolves when someone polls; players of that match poll, and the admin page polls, so this is acceptable. Revisit if real events show otherwise.
- Trophy art (a small icon / title banner) needs an asset request to Ball (ChatGPT); this version ships with a plain text + emoji trophy.
- Prize amounts, planned dates and rules text are entered per tournament in the Admin; there are no hard-coded numbers.
