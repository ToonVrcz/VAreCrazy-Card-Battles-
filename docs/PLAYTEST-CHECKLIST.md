# Closed playtest — checklist (10–30 players)

## Before inviting (owner)
- [ ] Create a Google Form for bug reports, set `FEEDBACK_URL` in `public/play.html` (the report button stays hidden until then).
- [ ] Upload missing art in Admin (EVO-002..010, FUS-002..010, Signature cards) or accept placeholders.
- [ ] Set the Lv.99 shop price in Admin (or leave Lv.99 out of the announcement).
- [ ] Tell players: use the in-game "รหัสกู้คืนบัญชี" (Profile) and save it; clearing the browser without it loses the account.
- [ ] Check the Supabase/Vercel plan limits (rooms poll every 1.5 s).

## Test script for players (send as a message)
1. Open https://varecrazy-card-battles.vercel.app/play on your phone. Portrait and landscape both. Install to home screen if you like.
2. Play 1 bot game to the end. Build a deck in "เด็ค" and play again with it.
3. Pair up: one creates a room, the other joins by code; also try "จับคู่ด่วน" at the same time from two phones.
4. Play a PvP game of 6+ turns. Check: reward after the game, match history, EXP/Level and missions in More > Missions, claim a mission.
5. After the game press "เล่นอีกรอบ" on both phones; try declining once.
6. Send emotes during a game (menu > อีโมจิ).
7. Shop: buy one Lv.40 card, add it to a deck, use it in a game.
8. Profile: copy the recovery code, open the game in another browser, restore with it.
9. Report anything odd with a screenshot: device, browser, what you pressed, what you expected.

## Owner monitoring during the test
- Admin: players and economy panels, audit log. Supabase logs for edge function errors.
- Known intermittent: e2e bot-game checks; PvP production history is still small (verify rewards/anti-farming with real matches).
