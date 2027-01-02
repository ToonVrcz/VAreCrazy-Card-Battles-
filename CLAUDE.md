# VAreCrazy Card Battle — notes for Claude Code

Owner: Toon. **Reply in Thai, keep it short** (he mostly works from a phone). Ask only when truly blocked.

## Hard rules
- **Never deploy until Toon says "Deploy".** Pushing to `main` auto-deploys the web on Vercel. Work on a branch, run tests, and wait.
- Deploy = (1) apply new DB migrations to Supabase, (2) deploy the edge function, (3) merge to `main` + push, (4) verify live endpoints.
- Do not print or repeat the admin password. Do not force-kill anything he runs himself.
- The Universe repo (`xaphdev/VAreCrazy_Project`) is read-only and **not connected yet**; `src/universe/` + `docs/UNIVERSE-INTEGRATION.md` are the prepared adapter only.
- Stack: TypeScript + Supabase + Vercel. Avoid anything that adds paid cost without asking.

## What this is
A web card game (`/play`) plus Admin CMS (`/`) to be plugged into varecrazy.com/th later.
- Live: https://varecrazy-card-battles.vercel.app (game at `/play`, Admin at `/`). Note: `/play.html` is NOT routed (404); always use `/play`.
- Supabase project id: `jcjqooeckoapoikcwpet`, edge function name `api` (verify_jwt = false). Vercel project `varecrazy-card-battles-`.
- GitHub: `ToonVrcz/VAreCrazy-Card-Battles-`.

## Layout
- `src/engine/` — pure game engine (game.ts, bot.ts, deck-view.ts, turn-timer.ts, cards...). Server-authoritative; no I/O.
- `src/server/` — api.ts (routes), rooms.ts (online rooms, polling 1.5s, timers processed lazily on poll/act), economy.ts (players/wallet/shop), admin services.
- `src/edge/index.ts` — Supabase edge entry (Deno). `src/universe/` — Universe module contract + adapter (unused).
- `public/play.html`, `public/admin.html` — vanilla JS pages. `public/engine.js` is a **generated** browser bundle.
- `db/migrations/NNN_*.up.sql|down.sql` — 001..050 are applied to production (020 intentionally skipped; 015_level_frames was applied under the name 014_level_frames). Next new migration = 051 (written on branch `fix/lv15-no-heal`, NOT applied).
- `vercel.json` — rewrites: `/` → admin, `/play` → play.html, `/api/*` → Supabase function, `/media/*` → Supabase storage.
- `tests/` — vitest + PGlite (in-memory Postgres).

## Commands
- Tests: `npm test` (~150 tests; the full run can exceed 2 min, so run it in the background with output to a file).
- Rebuild browser engine after changing anything under `src/engine` or `src/play-entry.ts`:
  `npx esbuild src/play-entry.ts --bundle --format=iife --global-name=VCZE --minify --charset=utf8 --outfile=public/engine.js`
  (verified byte-identical to the committed file)
- Admin Effect editor tools (generated; rebuild after changing `src/engine/effect-registry.ts` or `effect-text.ts`):
  `npx esbuild src/admin-entry.ts --bundle --format=iife --global-name=VCZX --minify --charset=utf8 --outfile=public/admin-tools.js`
  Local browser check: `PORT=8799 node scripts/cms-effects-e2e.cjs` (in-memory DB, no production).
- Edge function bundle (do this, then deploy the whole file as `index.ts`):
  `npx esbuild src/edge/index.ts --bundle --format=esm --platform=node --external:@electric-sql/pglite --external:postgres --minify --charset=utf8 --outfile=/tmp/edge.js && sed -i 's#from"postgres"#from"npm:postgres@3"#g' /tmp/edge.js`
  The bundle is ~76 KB. Pasting it by hand is error-prone; last time a stub `index.ts` that imports the bundle from a commit-pinned raw GitHub URL (temporary branch, repo is public) worked, then the branch was deleted.
- Rollback: Vercel dashboard rollback for web; for the edge function rebuild the bundle from an older commit and redeploy.

## Game design (decided by Toon)
2 players; LP 100; hand max 10; 7 field slots + 5 back-row slots (spell/trap); main deck 40 cards (max 3 copies, at least 3 Lv.15 characters); phases main → battle → end; first player cannot attack on turn 1; damage = ATK − DEF (min 1) with counter-attack, **direct attack on the player is capped at 60 LP per hit (owner decision 2026-11-26, `RULES.directCap`; deployed 2026-11-26)**, element multiplier 1.5 / 0.75; Lv.15 summon is free (1 per turn); evolution 1 per turn needs 1 Evolution card + sacrifice (Lv40: 1, Lv70: 2, Lv99: 3), keeps damage taken; Fusion stacks two cards in one slot. **Special summon (owner 2026-12-08, deployed):** Evolution and Fusion share ONE special summon per turn (`Player.evolved`), separate from the 1 normal Lv.15 summon (`Player.summoned`). **Element matrix v2 (migration 053, applied):** Dark beats all but Holy; Holy beats Dark only; Neutral and Physical beat Holy; Earth beats Lightning + Wind.
- **Evolution deck** (separate, max 15): holds Lv.40/70/99 forms, which cannot be in the main deck. The form is chosen from it when using the Evolution card.
- Economy: guest profile (secret key in the browser, hashed in DB), starter 500 points; PvP match (≥ 6 turns): win = 50 points, loss = 10 (a surrendering/absent player gets nothing); every 50th match = +10 Vrcoin (owner 2026-12-02); shop: Lv.40 = 500 Point (= the welcome gift; 046 set 700, reverted by 047), Lv.70 = 100 Coin; currency names (owner 2026-12-02): **Point** = farmable in-game currency, **Coin** (DB/code name `vrcoin`) = bought with real money or earned from events, Lv.99 price not set; max 3 copies per card. Prices editable in Admin.
- Online: per-seat tokens, 90 s turn timer (auto end turn; 3 timeouts = loss), absent > 2 min = loss, resign button.
- Rules in the Admin rules table are mostly Claude proposals Toon accepted ("ตกลง"); element matrix is a proposal.

## Backlog (cleaned 2026-12-30; keep this list current, delete items when done or cut)
- **Cut by owner (do NOT do):** official Synergy sample deck, EVO/FUS image upload, Discord bug-report check, OG-1 backup decrypt test, bug "unit not gray / cards vanish after attack".
- **Waiting for human testers or the owner's date (owner 2026-12-30: leave waiting):** real-phone tests (graphics perf, landscape lobby), real new players, PvP anti-farming real-match test, OPS-01 database backup (`D:\\VAreCrazy_Backup\\setup\\setup.bat`, run when not live) + restore rehearsal, Universe connection, Gems / Battle Pass (after Universe import), Lv.99 shop price, items listed "after beta opens" in the checklist sheet.
- **Not built yet:** art for 11 LALAPING pack cards, SATOSHI pack.
- **Owner cleanup:** merged GitHub branches can be deleted (owner's confirmation needed; Claude's proxy may block branch deletion). Never delete `tmp-edge-bundle-s*` (edge rollback refs).

## Player card prizes in friendly tournament rooms (2026-12-23: DEPLOYED)
Code `src/server/tournament-escrow.ts`, routes `prize-cards`/`prizes`, UI `tnPrizeBox`; tests `tests/tournament-card-prizes.test.ts`, `scripts/tournament-prizes-e2e.cjs`. The host may change or take back the prize until the room starts. Rules (owner: "เอาตามแนะนำ"; not gambling: no entry fee):
- Host puts up own cards as the prize: Epic or higher, and only copies NOT obtained with Coin (ledger records the source). Escrowed from the host's collection; returned if the room is cancelled.
- Needs at least 4 real players; no bots in a prize room.
- A card won as a prize cannot be put up as a prize again.
- Champion only, max 3 cards; if the champion is already at the copy cap the card returns to the host.

## Status (2027-01-02, phone Back button = in-game back DEPLOYED, web only)
No migration, edge `api` v113 unchanged (next new migration = 118). `vczBack()` in play.html closes the top layer on `popstate` (one spare history entry, armed on any input); in a match it never leaves; waiting room asks first; lobby needs two presses. Only back/close/cancel buttons are pressed (matched by their text, so start new back buttons with ‹ / กลับ). `scripts/phone-back-e2e.cjs` (`ONLY=landscape|portrait`). Not tested on a real phone. Web rollback: `dpl_ArRkR7uwV9xfQmit3qM7Az9gapfv`.

## Status (2027-01-02, unique abilities / spells / traps DEPLOYED: web + edge `api` v113 + migrations 115, 116, 117)
Next new migration = 118. Edge `api` v113 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s99` (commit 150ef57); rollback refs, do not delete: `s98` (v112), `s97`. Web rollback: previous Vercel production deployment (before this merge). Rollback order: down 117, 116, 115 + edge s98 + web. Not tested on a real phone.
Every Lv.15 partner has its own ultimate (`src/engine/ultimates.ts`, needs edge redeploy) and 44 character abilities changed so at most two share one shape (migration 115; Toon's 6 characters unchanged). An attack ability that destroys the target ends the attack. Spells/traps done too (same day): 35 cards (18 spells, 17 traps; migration 116; Toon's 6 untouched), no shape shared by more than two (`tests/unique-support.test.ts`). Fixed on this branch: trap `draw` / `damage` ops did nothing (TRP-093, TRP-094), and SPL-006 was offered with no Lv.15 in the graveyard. Migration 117 names the linked character on 12 linked spells. Balance of the 35 not simulated.
## Status (2027-01-02, SATOSHI pack part 2 (40 of 40) DEPLOYED: web + migration 114, edge `api` v112 unchanged)
Next new migration = 115. The last 11 cards (SPL-118, TRP-091..096, FUS-010..013) with art; FUSR-010..013 are copies of the FUS art. Rollback: down migration 114 + previous Vercel deployment. Not tested on a real phone; themed Fusion balance sim not rerun for the 4 new cards.

## Status (2027-01-02, attack scene + banners + thin borders + tap-to-draw + counter-trap art DEPLOYED, web only)
No migration, edge `api` v109 unchanged. Owner "ถ้าเสร็จแล้ว Deploy ทั้งหมดเลย". Merged `fix/learn-stuck`: attack clash ~2.4 s (bot waits), turn banner (setting), fanned hand, floating art, 1px card borders; partner HUD after reload; arena win = the player taps to turn over the drawn card (server still grants at game end); TRP-057..060 were missing from the client seed (blank picture): `db/seed/counter-trap-4.json`, `tests/client-card-art.test.ts` (they share TRP-036's art). Suite 164 files / 1296 pass. Still open: owner's "chose partner but can't play" (not reproduced).

## Status (2027-01-01, draw first then choose the partner DEPLOYED: web only)
No migration, no edge change. A new player (arena on) is asked once on arrival to draw the 40 cards (`window.arWelcome`), then chooses the partner among the drawn characters (`pickDrawn` in `public/arena.js`: `/start` then `/partner`); the arena's first screen uses the same picker. Older free-base accounts are unchanged. Test `scripts/draw-then-partner-e2e.cjs`. Web rollback: the production deployment before this commit (main fe285f5 or later docs/SATOSHI commits).

## Status (2027-01-01, SATOSHI story enemy decks DEPLOYED: edge `api` v112, no migration)
Edge `api` v112 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s98` (commit 0c553f0); rollback refs, do not delete: `s97` (v111), `s96`. Next new migration = 114 (reserved for SATOSHI pack part 2).
Owner 2027-01-01: story enemy decks must belong to the character (Story combos, Fusion partners, Signature, team = `docs/story/DECK-BUILDING-RULES.md`). RAT THUNDER was in 5 of 8 decks; now in none. Bonus LP keeps the difficulty; win rates in `docs/story/satoshi.md`. The owner card is not forced to come out first. Do the same for every new story.

## Status (2027-01-01, SATOSHI pack part 1 (29 of 40 cards) DEPLOYED: web + edge `api` v111 + migration 113)
Next new migration = 114 (reserved for part 2). Edge `api` v111 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s97` (commit 5d92e07); rollback refs, do not delete: `s96` (v110), `s95`. Rollback: down migration 113 + edge s96 + previous Vercel deployment.
Owner 2027-01-01: open with the cards whose art is done, add the other 11 on 2 Jan. Migration 113 = 27 new cards + SATOSHI-015 + SPL-029 (applied in production as an equivalent compact SQL; same result hash on a production snapshot). Held back (no art): SPL-118, TRP-091..096, FUS-010..013, listed in `HOLD` of `scripts/build-satoshi-pack.py`, SQL in `db/pending/satoshi_pack_part2.*.sql`. Themed Fusion of the four pairs does not exist until then. At part 2 also change the banner text "29 จาก 40 ใบ" in play.html.
- Sim (production snapshot + 113, 100 games/character, RAIN-COURIER 300): new characters 44-57%. SATOSHI-015 about 61% before, 66% after (above the 59% band already before the pack, stats untouched). Pack team vs random decks 61% (LALAPING 58, Follow You 57).
- `scripts/pack-synergy-sim.ts` now reads the production snapshot: the repo-seed version loaded no characters and reported 100% for every team. Full suite 163 files / 1295 pass; `scripts/satoshi-pack-e2e.cjs`. Real phone not tested.

## Status (2027-01-01, SATOSHI story DEPLOYED: web + edge `api` v110, no migration)
Next new migration = 113. Third story, details in `docs/story/satoshi.md`. Edge `api` v110 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s96` (commit 06daed6); rollback refs, do not delete: `s95` (v109), `s94`. Web rollback: `dpl_GViW66twqafiFSTzjRW8rYHa7DJE`. Preview branch `preview/story-satoshi` has a browser-only shim: NEVER merge it. Not tested: real phone, whole story in one sitting. Next: SATOSHI 40-card pack (team `pack-satoshi`).

## Status (2027-01-01, card faces v3 DEPLOYED: web only)
No migration, edge `api` v109 unchanged (next new migration = 113). Owner approved the design: his frames compressed in `assets/frame/v3/` (character frames have three slots HP/DEF/ATK), ability badges, element badge, rarity painted on the frame (legendary = gold, owner rejected rainbow and thick/colored borders), name follows the ribbon and wraps to 2 lines (must never cross the ribbon lines). Renderer `svg3` in `public/card-renderer.js`; Admin frames are mapped to the compressed copies in play.html (`FR3`); a newly uploaded Admin frame still renders with the old layout. `/media/*` is cached 1 year (content-hashed names). Board and hand tiles unchanged. Checks: `scripts/card-names-e2e.cjs`. Web rollback: `dpl_76EXnvTvyzjBURVWyQQJbWdGHqug`.
- Supabase quota: December Cached Egress 8.16 GB > 5 GB (grace until 2027-01-17); the 13 MB of no-cache frame PNGs is the likely cause, not proven.
- `D:\VAreCrazy_Backup` automatic backup IS set up (2027-01-01, restore test OK), runs at each sign-in.

## Status (2027-01-01, LALAPING pack part 2 DEPLOYED: web + migration 112, edge `api` v109 unchanged)
Next new migration = 113. The last 11 cards are released (pack = 40). Migration 112 applied (history rows 110-112 added). Card art: the 11 new + CRYSTAL-WARDEN, LANTERN-CHILD, CHOIR-SISTER are full size; the other 24 became full size on 2027-01-01 (DEPLOYED, web only). When the Figma MCP limit is used up: open the file in Claude in Chrome on the streaming PC (signed in), File > Save local copy; the .fig is a zip whose `images/` holds every original; resize there with PowerShell and bring the files back with Desktop Commander. Web rollback: `dpl_25DjfUvFQykALxUZpumzJ7mbjJzM`; down migration 112 removes the cards. DB backup before deploy: JSON export sent to the owner in chat; `D:\VAreCrazy_Backup` automatic backup is NOT set up yet (owner must run setup.bat).

## Status (2026-12-30, audit bug fixes DEPLOYED: edge v109 + web)
No migration (next = 112). Edge `api` v109 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s95` (commit 2fa34eb); rollback refs, do not delete: `s94` (v108, 9cb3bad), `s93`. Web rollback: `dpl_ERDRsUP7ab51GMCVRGgdNkYxPyG2` (72fa285).
PvP game-over box says why nothing was paid (`meta.noReward`); card detail wires only its own buttons; exam goal line no longer covers the partner portrait; stale PRs/issues closed. Unit 161 files / 1283 pass; browser checks all pass after reruns. Not traced: player `client_error` "reading 't'" (last 2026-12-28).

## Status (2026-12-30, Collection: right Fusion card per pair + "มี n/3" badge DEPLOYED, web only)
No migration, edge unchanged (v108). Web rollback: `dpl_AR56wxrdLkEqGTgr6Hu3B6TLPRsr` (dd98695). Known, not fixed: `arena-new-player` "the goal line covers no card and no button" fails on phone landscape (already on main).
Collection > Fusion (also the beta combo list and the effect simulator) showed the general Fusion card for every pair and listed A+B and B+A apart. `fusSets()` in `play.html`: one entry per pair, the higher bonus, the themed card (`TFUS`) when it exists in `BY`, else FUS-001; bonus includes the themed extra. FUS-006..009 appear by themselves once LALAPING part 2 is released. Badge: `haveN` / `haveTx` = "มี n/3" or "ยังไม่มี" (free base copy included, same number as the deck editor) on every collection page, set page and side panel instead of "ฟรี"; it sits top left, because the (i) button covered it. Collection progress counts the same way, so old accounts show a higher number. Check: `scripts/fusion-sets-e2e.cjs`.

## Status (2026-12-30, draw again stays in the same pack DEPLOYED, web only)
No migration, edge unchanged (v108). Web rollback: `dpl_C8V4SerR7mWNAWRX4YgvVcqibSWn` (5a4142a).
"สุ่มต่อ" and "‹ กลับ" on the draw result page opened Follow You after any pack (`packView()` hard-coded). They now open the pack that was drawn from (`r.pack`). Check: `scripts/lalaping-pack-e2e.cjs`.

## Status (2026-12-30, a partner in every mode DEPLOYED: edge v108, then web)
No migration (next = 112). Edge `api` v108 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s94` (commit 9cb3bad); rollback refs, do not delete: `s93` (v107, aeeb679), `s92`. Web rollback: `dpl_J9wafvkMcnCuipnQuY7Syap7Kt8t` (be662c2).
Server `Rooms.givePartners` now also runs for Story/Adventure duels (the boss `enemyCard` is its own partner, Lv.15 form) and tournaments (partners kept in `meta.tournament.partners`, so a Bo3 match never changes them). Client `botPartners` also in exam, element challenge, learn games and practice; tutorial = player only (`solo`), because the bot follows a script. Arena bot still has no partner. Checks: `tests/partner-main.test.ts`, `scripts/partner-modes-e2e.cjs`, `scripts/partner-bot-e2e.cjs`; difficulty: `PARTNER=1 STORY=follow-you npx tsx scripts/story-enemy-sim.ts`.

## Status (2026-12-30, story/arena result screen stays after a redraw DEPLOYED, web only)
No migration, edge unchanged (v107). Any redraw after the game (phone resize) drew the PvP end box ("ไม่ได้รับรางวัล", Rematch) over the story or arena result, which is drawn once (player report; Point had been paid). Redraw checks in `scripts/story-e2e.cjs`, `scripts/arena-e2e.cjs`. Known, not fixed: on real PvP the no-reward text says "จบเร็วเกินไป" also when the daily cap or per-opponent limit is the reason.
Web rollback: `dpl_5oXLi51HMSAiBMDEaAv17AC9BDvE` (72292ed).

## Status (2026-12-30, finger tap on a ready unit attacks DEPLOYED, web only)
No migration, no edge change. Phone portrait: a finger tap on a ready unit was snapped by the browser to the element badge and opened the element window. `.c.rdy` (my units that can still attack, battle phase) lets taps through the badge. Test taps with `hasTouch` + `p.tap`, not mouse clicks (`scripts/attack-lone-target-e2e.cjs`). Owner 2026-12-30: keep the deployed PvP rules (war modes locked on the server until exam/ready; new players play arena-rules PvP). Web rollback: the production deployment before this merge.

## Status (2026-12-30, choose the partner on every deck page DEPLOYED, web only)
No migration, edge `api` v107 unchanged. Web rollback: the production deployment of commit baaff33. The partner is chosen on the deck list, war editor, compact view and arena deck: `arPart` / `arPart.pick` in `public/arena.js`, overlay `#pkp`, so an unsaved deck is kept. Owner decisions: ONE partner for all decks (`arena_players.partner`), and no change during a match (the partner is copied into the game state at the start; tested in `tests/partner-main.test.ts`). Check: `scripts/partner-deck-e2e.cjs`. Not tested: real phone.

## Status (2026-12-30, partner + ultimate in the main bot and PvP games DEPLOYED: web + edge `api` v107, no migration)
Next new migration = 112. Edge `api` v107 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s93`; rollback refs, do not delete: `s92` (v106). Web rollback: the production deployment of commit fbf9462. While the arena switch is on, war bot games (client, `botPartners`) and war PvP rooms (server, `givePartners` at start and rematch) give each side a partner: the one chosen in the arena, else a Lv.15 of its own deck. Not in tutorial, exam, Story, tournament; arena rooms keep their own. The opponent's partner is shown (`#ptnf`). Sim 300 bot games: one side only 53%, both 48.7%, none 48%. Tests `tests/partner-main.test.ts`, `scripts/partner-bot-e2e.cjs`. Known: `popup-fit` e2e "story win" sometimes fails on main too.

## Status (2026-12-30, PvP by rules + server locks + Draft leak + stuck lobby DEPLOYED: edge v106, then web)
No migration (next = 112). Edge `api` v106 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s92` (commit cb000d5); rollback refs, do not delete: `s91` (v105), `s90`. Web rollback: the production deployment of commit 4b33a0f (roll the web back before the edge).
PvP is chosen by rules: ลานประลอง (`mode:'arena'` rooms: `Rooms.create/join` with an `ArenaSeat` from `Arena.seat`, rematch, lobby label) or สมรภูมิ (full rules). `rulePick`/`pvpRule` in play.html; the arena room form waits for `features.arenaRooms`, so the web on an old edge only offers the arena queue.
`Economy.needWar` locks full-rules PvP, Story/Adventure duels and tournaments on the server until the exam is passed or "ฉันพร้อมแล้ว" (accounts from before the arena, beta and bots are in; no account = 401 while the arena flag is on). This replaces "Online PvP opens after drawing" for war rules.
Arena PvP draws: 10 paid wins a day, 3 against the same player (`pvpDrawLeft`, ledger kind `arena_pvp`, hidden from players).
The game plays `LIVE_CARDS` (src/server/live-cards.ts): published cards; a card back in Draft keeps its last PUBLISHED version in the game until published again; never-published cards are nowhere. To take a card out of the game: Archive it. Test fixtures must publish their cards.
`Rooms.start` keeps counting `version` (it was reset to 1, so a guest who missed a poll stayed in the lobby). Arena PvP polls at the normal speed (was 12 s). Tests: tests/pvp-modes.test.ts, scripts/pvp-modes-e2e.cjs.

## Status (2026-12-30, buttons always on screen on landscape phones DEPLOYED, web only)
No migration, no edge change. Web rollback: the production deployment of commit 410f471. Owner report: no button after the Story reward draw. (1) Reward card `.srw`: picture beside name and buttons. (2) Height <= 560 landscape: the last `.box > .acts` row (max 4 children) is sticky at the bottom; arena result `.arend` fits. Check any new pop-up with `scripts/popup-fit-e2e.cjs` (28 windows x 2 sizes) and `scripts/story-reward-e2e.cjs`. Not tested: real phone.

## Status (2026-12-30, one-tap attack on a lone target + choose your arena partner DEPLOYED, web only)
No migration, no edge change. (1) Tapping an attacker when only one thing can be attacked opens "attack or not" at once (fast mode attacks; confirm off outside fast mode = still tap the target). `scripts/attack-lone-target-e2e.cjs`. (2) Accounts from before the arena may pick their partner on the first arena screen (client: `/start` then `/partner`). Owner then asked for partner + ultimate in MAIN bot and PvP games (ข2), not built yet. Web rollback: the production deployment before this merge.

## Status (2026-12-30, card strip in the compact deck view + purple and gold buttons DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 112). Web rollback: the production deployment of commit 166df28. (1) Compact deck view: strip `.ks` at the bottom shows the last tapped card (name, numbers, ability) with + and -; tapping it opens the big details, "กลับไปจัดเด็ค" returns. (2) Owner: buttons follow the dark fantasy theme, no plain green or red ones. `.g` = gold with dark text (main action), `.r` = dark plum, others purple with a gold edge, battle phase button gold. Check any new button with `scripts/button-theme-e2e.cjs` (colour + contrast on every page). Not tested: real phone.

## Status (2026-12-29, compact deck view DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 112). Web rollback: the production deployment of commit 33e3d5e. Button "▦ แบบย่อ" in the deck editor (war + arena) opens `#dkc` (`compact()` inside `deckEditor`): pictures only, deck pane + owned pane, tap = add / take out, hold or right click = read the card. It sits over the normal editor, uses the same counts and presses the normal editor's own buttons (`#dau`, `#dx`, `#dsv`, `#dcl`, `#dat`, `[data-tab]`): keep those ids. Choice remembered in localStorage `vcz_deck_view` (`c`/`n`, default normal). Do not use `data-z` outside the battle board (its click handler is on document). Test `scripts/deck-compact-e2e.cjs`. Not tested: real phone.

## Status (2026-12-29, mode guides + ultimate button + deck counts DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 112). Web rollback: the production deployment of commit 3ff6a4f. From a player review. (1) "?" on every card of the mode sheet: why / how / what you get (`MODES` in `public/arena.js`; reward numbers are typed there, change them with the economy). (2) ลานประลอง: three-page guide before the first fight (`arenaGuide`, localStorage `vcz_arena_guide`), "?" on the arena page opens it again. (3) `#ultb` is always on screen (grey x/5, gold when usable), one-time bubbles `vcz_ult_tip1/2`. (4) Deck editor (war + arena): "ในเด็ค n · มี k/3" on every card, + past the limit says why. Test `scripts/mode-guides-e2e.cjs`. Not tested: real phone.

## Status (2026-12-29, pack Synergy teams DEPLOYED: web + migration 111, edge `api` v105 unchanged)
Next new migration = 112. Full suite 158 files / 1265 pass. Rollback: down migration 111 (web may stay).
Owner "ตกลง Synergy": every pack is a SECOND team of its characters (keys `pack-follow-you`, `pack-lalaping`, `pack-satoshi`), the 7 adventure teams stay; the per-unit cap covers both. Skills from 4 units: LP damage 3 / LP heal 5 / draw 1. SATOSHI's team has one member until his pack exists: that pack's migration must add `card_affiliations` rows (and re-run `scripts/pack-synergy-sim.ts`). Arena mode does not use Synergy. Web: the Synergy list hides teams that cannot be formed yet, card detail lists team mates per team. Tests `tests/pack-synergy.test.ts`. Preview branch `preview/pack-synergy` patches the config in the browser: NEVER merge it.

## Status (2026-12-29, PvP for new players, 9 exam lessons, first-visit fix DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 111). Owner: (1) a new account may play Online PvP (quick match, rooms) once the 40 cards are drawn; Story, bots and rank stay locked until the exam or the skip button. (2) The draw screen opens only from the ลานประลอง button. (3) First visit: the partner grid waits for `window.arKnown` (it flashed for new players). (4) Fixed: the inventory was not reloaded after the 40-card draw, so decks were empty until a refresh. (5) Exam = 9 lessons: notes for what the chapters never covered (`LESSONS[].notes`, progress `vcz_exam_read`), lesson 8 Synergy + Story (needs live teams from `/api/play/config`), lesson 9 the final. Not tested: real phone, a whole exam by hand. Web rollback: the production deployment of commit 636271b.

## Status (2026-12-29, lock leaks on events page closed + skip button on the exam page DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 111). Arena-locked accounts: events cards and announcement links into Story/PvP/bots/rank are greyed and lead to the arena page. "ฉันพร้อมแล้ว เข้าสมรภูมิเลย" now sits at the bottom of the exam page (owner 2026-12-29). The lock stays client-side guidance (owner chose this; the server does not check `war_ready` for modes and `/ready` checks nothing). Not closed: a friend's invite link (`?join=`) still lets a new account into a PvP room. Web rollback: the production deployment of commit 206ca42.

## Status (2026-12-29, draw lists show character names DEPLOYED, web only)
Draw pages list characters by their own name (not the class) and as "ตัวละคร Lv.15" / "ฟิวชั่น" instead of "เวทมนตร์". Check: `scripts/lalaping-pack-e2e.cjs`. Edge `api` v105 and migrations unchanged. Web rollback: the Vercel production deployment of 16662d6 (`dpl_84mdqBq8k1uZgBvyvugyKpwSZV2L`).
## Status (2026-12-29, war exam = 8 lessons DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 111). Owner: the exam teaches each card type, then an easy bot game with a lent deck of that type; the player must use the card AND win. `src/engine/exam.ts` (lessons: character, spell, trap, board+element, Signature, evolution, Fusion, final), tutorial chapters are the teaching part, progress in localStorage `vcz_exam`, UI `examPage/startExam/examOver` in `public/arena.js`; rebuild `public/engine.js`. Exam card on the mode sheet: black and white until the partner is drawn, then opens the exam. Tests `tests/war-exam.test.ts`, `scripts/arena-new-player-e2e.cjs`. Not tested: real phone, a whole exam played by hand. Web rollback: the production deployment of commit 37f2fa9.
FIXED in source and browser bundle only: the Fusion log line and `fuse` event were inside a comment (game.ts) since b75a9bf; online rooms keep that until the next edge deploy.

## Status (2026-12-29, war exam easy to find + its pictures DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 111). Locked (arena-only) accounts: green exam card on the mode sheet, tapping a greyed mode opens the arena page, exam block first on that page, note on the first draw screen. Owner's pictures `assets/lobby/war-exam-wide|tall.webp` are for the EXAM card/block only; ลานประลอง keeps its own art (owner 2026-12-29). Test `scripts/arena-new-player-e2e.cjs`. Web rollback: the production deployment of commit e4fecae.

## Status (2026-12-29, bigger characters in the landscape lobby DEPLOYED, web only)
No migration, edge `api` v105 unchanged (next new migration = 111). `assets/lobby/lobby-art-v2.jpg` = the old art with the characters and Play Battle enlarged 1.12x to fill the floor; `.c-play` and the bot level chips moved to match. Portrait unchanged. Web rollback: the production deployment of commit 692319e.

## Status (2026-12-29, LALAPING pack part 1 (29 of 40 cards) DEPLOYED: web + edge `api` v105 + migration 110)
Next new migration = 111. Edge `api` v105 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s91` (commit 46be3a1); rollback refs, do not delete: `s90` (v104), `s89`. Web rollback: the Vercel production deployment of 2cd013b. Full rollback order: web, edge s90, then down migration 110 (deletes the drawn copies). Full suite 156 files / 1257 pass, 1 skipped. Not tested: real phone.
Owner 2026-12-29: open with the cards whose art is done, add the other 11 later. Migration 110 = 27 new cards (10 characters, 10 Signature, 7 spells) + LALAPING-015 + SPL-020 = 29 in the pack. Held back (no art): SPL-105, TRP-080..085, FUS-006..009, listed in `HOLD` of the generator, SQL ready in `db/pending/lalaping_pack_part2.*.sql` (NOT a migration; give it the next number when the art is in). Themed Fusion of the four pairs does not exist until then. The 27 pictures are 256 px originals scaled up: replace with the full-size Figma files. Preview branch `preview/lalaping-pack` fakes the draw API in the browser: NEVER merge it. Full notes of the 40-card build:
40 cards `pack='lalaping'` = LALAPING-015 + SPL-020 + 38 new (10 Lv.15 characters, SPL-093..105, TRP-075..085, FUS-006..009 with result cards FUSR-006..009). Same prices as Follow You. Generator `scripts/build-lalaping-pack.py`; owner's list = doc tab "แพ็ค 40 ใบ". No Story links, no enemy decks for the new characters.
- Sim (production snapshot + 108, 120-200 games per card): new characters 39-56%, LALAPING 58% before / 55% after. DEF raised from the doc: Bubble Sprite 9 -> 11, Pilgrim 12 -> 13.
- ART IS TEMPORARY: 27 cards use 256 px thumbnails of the final art, 11 use crops of story scenes (SPL-105, TRP-080..085, FUS-006..009; FUSR = copies). Final art: Figma file `c4cyftjKvSsH86w6eRb6ms`, nodes 6:2..6:16 = TRP-075, SPL-095, TRP-076, TRP-077, TRP-078, SPL-096, TRP-079, SPL-097..SPL-104 (1024 px, download links expire 2027-01-02). AI credits reset 2027-01-01 07:00 Bangkok, then make the 11 missing ones.
- Shop/deck pack lists are generic now (`PKN` in play.html); the banner shows only when the server sells the pack. Also fixed: themed Fusion cards no longer say "not active yet". Check: `scripts/lalaping-pack-e2e.cjs`.
## Status (2026-12-29, portrait lobby without bottom bar + arena card art DEPLOYED, web only)
No migration, edge `api` v104 unchanged (next new migration = 110). Portrait lobby only: `.pvnav` hidden (tiles cover it), the lobby scrolls, events panel reachable. Mode sheet arena card uses `assets/lobby/arena-card.webp`. Test `scripts/lobby-tall-hero-e2e.cjs`. Web rollback: the production deployment of commit 37ed1b2.

## Status (2026-12-29, tall lobby hero art DEPLOYED: web + migration 109)
Edge `api` v104 unchanged; next new migration = 110. Owner's tall art `assets/lobby/pv-hero-arena-full.webp` (1024x1536) is in the `lobby_hero` slot (portrait lobby only; landscape does not use it). Rollback: down migration 109 (back to the 2026-12-01 upload).

## Status (2026-12-29, portrait lobby art + PvP cards + story run fix DEPLOYED: web + edge `api` v104, no migration)
Next new migration = 109. Edge `api` v104 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s90` (commit 906167c); rollback refs, do not delete: `s89` (v103), `s88`. Web rollback: `dpl_8Jb5TMcyr4FnGU1ohLM8JdoSg3mx` (6d0ffe3). Full suite 155 files / 1253 pass, 1 skipped.
- Story run = the six paying duels (the fixed-deck opening is not needed; players were stuck at 6/7). Shop side button opens the card shop; collection page has it too. Lobby room buttons removed (PLAY BATTLE > ONLINE PVP, now art cards).
- Portrait lobby hero (Admin slot `lobby_hero`): tall picture (h > 1.2w, use 1024x1536, characters in the top 38%) fills the hero; wide picture sits above the button. `scripts/lobby-tall-hero-e2e.cjs`. The Admin hint text for the slot still shows the old size.

## Status (2026-12-29, arena stage on the war pages + no duplicate Point for existing accounts: DEPLOYED, web + edge `api` v103)
No migration (next = 109). Edge `api` v103 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s89`; rollback refs, do not delete: `s88` (v102), `s87`.
Accounts still in the arena see the normal lobby and pages; what is closed is greyed (modes, war cards in collection / deck / shop) and everything opens on the exam pass or "ready". Arena deck = the war deck editor with the partner on top (`deckEditor(d, st, ar)`); the arena card shop is gone, the normal draws give such accounts only arena-usable cards (`arenaUsable`, `Economy.drawLimit`). New accounts never get free base cards, war included: they own only what they draw or buy. Accounts with free base cards get no duplicate Point from arena wins.

## Status (2026-12-29, ลานประลอง DEPLOYED: web + edge `api` v102 + migration 108; arena switch ON)
Next new migration = 109. Edge `api` v102 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s88` (commit ec4f0e8); rollback refs, do not delete: `s87` (v101), `s86`. Web rollback: the Vercel production deployment before this merge. To close the mode use Admin "🏟 ลานประลอง เปิด/ปิด".
One inventory. Accounts made while the switch is ON: `players.free_base=false`, see only the arena (lobby wrapped) until they win the last learn-mode game ("exam", client reported) or press ready (`/arena/ready`); 40 cards incl partner, partner and cards all drawn at random (no choosing, owner 2026-12-29). Arena: own 39-card deck builder (localStorage `vcz_arena_deck`, checked by `arenaDeckProblem`), card shop (draw price, never a useless copy), own PvP queue (`/arena/match`, winner draws a character after 6+ turns, no Point). Existing accounts see everything. Tests `tests/arena-*.test.ts`, `scripts/arena-e2e.cjs`, `scripts/arena-new-player-e2e.cjs`. Not done: PvP tried between two real browsers, real phone; arena PvP gives no Point. Bot wins pay 10 Point, max 100 a day, all accounts (owner approved 2026-12-29). Accounts with the free base cards get no duplicate Point (owner 2026-12-29; on `fix/arena-veteran-point`, waiting for "Deploy": edge + web, no migration).

## Status (2026-12-28, ลานประลอง phase 1 on `feat/arena-mode`, NOT deployed)
Waiting for the owner's "Deploy". Deploy = migration 108 (`arena_players`, `arena_cards`; existing players get every character) + edge `api` + web + `feature_flags` key `arena` = true (no Admin button yet). Easy mode: own collection, partner whose ultimate follows the card's own ability (`ultEffect`: whole board, fixed per kind: heal 30, damage 20, ATK ±15, draw 3, protect; nothing permanent; charge 5, once a game; bot-vs-bot win rate 52-68% with it, 50% without; shown on card details), 40 random cards once (tier ceilings in `src/engine/arena-deck.ts`: per 24 support rare<=4, epic<=2, legendary<=1; 16 characters rare<=2), server bot only, one character per win (duplicate = Point, cap 200/day). No elements, Synergy, Story, Signature, Evolution, Fusion or board cards. Admin page "🏟 ลานประลอง เปิด/ปิด" shows bot games today / 30 days (`arena_daily`); arena games poll every 12 s. Owner 2026-12-29: arena must get PvP, deck building and shop, on the SAME inventory as the main game (open: whether new players lose the free base cards). Code `src/server/arena.ts`, `public/arena.js`; tests `tests/arena-*.test.ts`, `scripts/arena-e2e.cjs`. Browser-only preview branch `preview/arena`: NEVER merge. Owner 2026-12-29: players from before the mode keep every character for now; it will be reset when the game joins VAreCrazy Universe (arena tables are separate, the main collection is untouched). Next phases: arena PvP/deck/shop; Adventure chapters; สมรภูมิ lock + partner there (last). Ultimate numbers not balance-tested.

## Status (2026-12-28, learn-as-you-play + picture mode page DEPLOYED, web only)
Web rollback: `dpl_G7BT4GqS1UYqyasgV3ZGJfF9ZaVP` (e15dd57). Full suite 1214 pass, 1 skipped. Owner idea after it (not built): a permanent easy mode (characters + spells + traps) vs Hard mode (full rules).
Web only (no migration, edge unchanged). A new player (no bot game, no match) gets a welcome screen (partner FOLLOW YOU / LALAPING / SATOSHI, the story characters, "เล่นเลย", tutorial, later) instead of the guide popup. Five real, losable bot games add one system each: characters, spells, traps, elements, Evolution/Fusion (`src/engine/learn.ts`, rebuild `public/engine.js`); game 1 enemy LP 40, no confirm taps. Progress in localStorage `vcz_learn`. `tests/learn-mode.test.ts`, `scripts/learn-mode-e2e.cjs`. After game 5 the result offers Story. Tutorial buttons are now "วิธีเล่น". The PLAY BATTLE sheet is a full-screen page of picture cards (Story first). Owner turns Adventure off in Admin himself. Not tested on a real phone.

## Status (2026-12-28, bot surrender fix + bigger Adventure guide pictures DEPLOYED, web only)
No migration, edge `api` v101 unchanged (next new migration = 108). (1) The flag button in a bot game reloaded the page without dropping the saved game, so `botResume` brought it back (player report); now `botQuit()` (`scripts/bot-resume-e2e.cjs`). (2) Adventure guide picker: the picture fills the card, upper half of the body (`scripts/adventure-e2e.cjs`); source art is only ~150 px wide, so it looks soft. Full suite 148 files / 1207 pass. Web rollback: `dpl_DEs2CRcjRChDkYSzdwPWfKK8EWss` (e73814f).

## Status (2026-12-28, PLAY BATTLE choices DEPLOYED, web only)
No migration, edge `api` v101 unchanged (next new migration = 108). PLAY BATTLE (portrait and landscape) opens `pvSheet`: ONLINE PVP, STORY, BOT (difficulty), DECK; lobby otherwise unchanged, tablet layout has no Play Battle button. `feat/central-lobby` was rejected: do not merge it. Full suite 148 files / 1207 pass; `scripts/play-button-e2e.cjs`. Web rollback: `dpl_Fpo9bPdncEaTk5APca4VdYsfcQcq` (0b13572).

## Status (2026-12-26, bot game survives reload DEPLOYED: web only)
No migration, edge `api` v101 unchanged (next new migration = 108). Owner: battle "dropped" to the lobby; events showed the page reloaded mid bot game (cause of the reload unknown). `botSave/botResume` in play.html keep a bot or challenge game in localStorage `vcz_botg` (6 h); quit/game over drops it; tutorial, card test, beta and online are not saved. Test `scripts/bot-resume-e2e.cjs`. Web rollback: `dpl_3pDxA8js7wLAYWcUnKX2DC4qBXGK` (b1137b5). Branch suite 146 files / 1198 pass; targeted tests pass on merged main.

## Status (2026-12-26, stop asking for finished tournaments + slower idle result screen DEPLOYED, web only)
Edge `api` v101 unchanged, no migration. Full suite 148 files / 1207 pass. Web rollback: `dpl_DzGq9JdgQx62tePNUVyHEvED5vKD` (79e81de).
`tnAfterDone` in play.html: when my match is over the page asks the tournament once and forgets it if it ended or I am out; else it looks for the next round every 10 s. A result screen left open for 2 minutes asks every 30 s instead of 3 s (`pollGap`). Before, every open page asked for a finished tournament every 5 s for ever (558 of 876 function calls on 2026-12-25). Test `tests/tournament-poll-stop.test.ts`.

## Status (2026-12-26, Beta QA + load test + slower polling, DEPLOYED, web only)
Web rollback: the production deployment of commit a9b5059.
No migration, edge `api` v101 unchanged. `pollGap` in play.html: online matches ask every 4.5 s on my own turn, 2 s on the opponent's, 3 s after the game, half as often when the page is hidden (was always 1.5 s). `tests/poll-gap.test.ts`. Full suite 147 files / 1202 pass; browser checks: `scripts/run-e2e.sh [name ...]` (starts and stops its own servers).
- PERF-01 done (2026-12-26, project `vcz-loadtest`, now paused; GitHub Actions on branch `tmp-loadtest-run`, pushing there runs it again): 200 players in 100 matches, 133 requests/s, no server error, poll p50 274 ms / p95 760 ms measured from the US. Use header `x-region: ap-southeast-1`: without it the function runs near the caller and each request takes about 3 s.
- QUOTA RISK: the Supabase organization is on the free plan (500,000 function calls and 5 GB egress a month, both projects together). At 1.5 s polling that is about 208 player-hours in online matches; with `pollGap` about 390. The owner decides on the paid plan.
- DB-01 done (Supabase history rows 099-101 added too). GAME-01 done.
- OPS-01: kit in `ops/backup/`, copied to `D:\\VAreCrazy_Backup\\setup` on the streaming PC. The owner runs `setup.bat` when not live and pastes one SQL command. Not yet run on Windows.

## Status (2026-12-24, discard-cost decline fix DEPLOYED: web only; DB-01 backfill; Beta link OFF)
No migration, edge `api` v101 unchanged (next new migration = 108). Merged `fix/decline-discard`: "ไม่ทิ้ง" on a discard-cost ability (WENDYWENDIE, THOMAS) now sends `pass` (was an invalid `respond` -1); `scripts/discard-decline-e2e.cjs`. Merged `fix/db01-migration-history`: production `schema_migrations` backfilled 009-107 (105 rows). Web rollback: `git revert` of the merge, or the previous Vercel production deployment. Suite 146 files / 1198 pass.
- Beta link turned OFF on production (`beta_access.enabled=false`, owner approved).
- Load test (PERF-01) pending owner's go: free Supabase project `vcz-loadtest` (`dzwxsshjlcmbmkgaddhx`, repo migrations + 94 seed cards, branch `tmp-loadtest-seed`), script `C:\Users\steam\vcz-loadtest\lt.mjs` on the streaming PC. Do not run while he is live. OPS-01 backup waits for his OK to download PostgreSQL binaries.


## Status (2026-12-24, first-win line fix + browser test refresh DEPLOYED: web only)
No migration, edge `api` v101 unchanged (next new migration = 108). Merged `fix/first-win-double` (includes `fix/qa-e2e`): `firstWinClaim` asks once per game and re-adds the reward line on every redraw of the result screen (`tests/first-win-claim.test.ts`); browser e2e scripts updated to the current UI. Web rollback: `dpl_FSgP83YLzDfkeqwrWcHwhW3eQqfd`. Suite 145 files / 1196 pass, playtest 30/30.


## Status (2026-12-24, fixed story decks hotfix DEPLOYED: edge `api` v101, no migration)
Next new migration = 108. Edge `api` v101 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s87` (commit 0dc629c); rollback refs, do not delete: `s86` (v100), `s85`. Opening duels (Follow You + LALAPING) dealt a random deck to players who did not own every copy: `buildGame` now takes `row.scripted` for seat 0. Test: "fixed opening decks" in `tests/campaign-api.test.ts`.

## Status (2026-12-24, LALAPING story DEPLOYED: web + edge `api` v100, no migration)
Next new migration = 108. Edge `api` v100 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s86` (commit e2bee23); rollback refs, do not delete: `s85` (v99), `s84`. Web rollback: `dpl_Gdc3Jre5auYdGRPqMBbmL1TVxgBz`. Full suite 144 files / 1191 pass. Not tested: real phone, whole story in one sitting.
Second story of Story Mode (`db/story/lalaping.json`, built by `scripts/build-lalaping-story.py`; dialogue + win rates in `docs/story/lalaping.md`; art `assets/story/lalaping/`).
- Story hubs may have `interludes` (scenes at N items). `checkDecksFor(..., scripted)` no longer needs the player to own shop cards of a fixed story deck. Follow You keeps its script.
- Tests `tests/campaign-lalaping.test.ts`, `scripts/story-lalaping-e2e.cjs`. Preview branch `preview/story-lalaping` adds a browser-only shim to `public/engine.js` (no Point, progress in the browser): NEVER merge it.
- Later: 40-card LALAPING pack (26 pictures missing, stats need a sim), SATOSHI story.

## Status (2026-12-24, events hub DEPLOYED: web + edge `api` v99 + migration 107)
Next new migration = 108. Edge `api` v99 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s85` (commit 3f90a7b); rollback refs, do not delete: `s84` (v98), `s83`. Web rollback: `dpl_CJfRLkqGbZh2BgrQc7d6vGwKpe5g`.
- Lobby events panel -> `eventsPage()` (announcement banners + Point farming cards, numbers from `events().rewards`). Admin events: kind, link, banner image. Suite 143 files / 1183 pass, `scripts/events-hub-e2e.cjs`.

## Status (2026-12-24, profile pictures + pre-beta batch 2 DEPLOYED: web + edge `api` v98 + migrations 105, 106)
(superseded) Edge `api` v98 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s84` (commit 3ae654b); rollback refs, do not delete: `s83` (v97), `s82`. Web rollback: `dpl_HdXzt4Gag5MRvWL4AYoNCCkBDrB3`. Main 5a9ab5f.
- Lobby deck and profile panels open their pages. Own profile picture (`POST /api/play/profile/picture`, `avatars.owner_player_id`, 150 KB, 5/day; admin avatar page deletes). Migration 105 also added the 16 missing Lv.15 avatars.
- Limits use `src/server/caller.ts` (cf-connecting-ip = unforgeable peer; x-forwarded-for + peer = client): signups, admin login, waiting rooms. Admin economy page: suspend / rename player (`PUT /api/admin/players/:id`). `client_error` keeps a cleaned message; Discord alert at 10 errors in 10 min.
- `scripts/playtest-server.ts` dismisses the rotate-phone cover for e2e. Open: QA-01 (re-run the e2e set), events hub page (owner 2026-12-24: Point-farming activities with banners), OPS-01 backup, PERF-01, DB-01, GAME-01.

## Status (2026-12-24, pre-Public-Beta fixes DEPLOYED: web + edge `api` v97, no migration)
Next new migration = 105. Edge `api` v97 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s83` (commit 15cc19a); rollback refs, do not delete: `s82` (v96), `s81`. Web rollback: `dpl_1A5TmEpEPyYJ8tmD3usVbGbAN7yS`. Merged `fix/pre-beta` (main c77283e).
- Audit 2026-12-24 (nine reports sent to the owner): fixed SEC-01 (online decks shuffled with crypto before the engine), ECO-01 (`ECONOMY.maxRewardedPerDay` = 10 paid PvP matches per player per day, owner approved), SEC-03 (`.vercelignore`: only public/, assets/, vercel.json deploy), SEC-06 (preview headers need `feature_flags.preview`, no row = off), ADM-01, SEC-09, UX-01, PRIV-01, DOC-01. Full suite 140 files / 1168 pass.
- Still open (tracked in the owner's checklist artifact https://claude.ai/artifact/5YfevanEh4bhjVhDpb98Kb, target beta 2026-12-31): SEC-02 signup flood and SEC-05 admin lockout (need to learn which client IP the edge can trust), OPS-01 database backup to the streaming PC, ADM-02 ban tool, SEC-04, LOG-01, QA-01 (20 stale/failing e2e), PERF-01, DB-01, GAME-01 (owner turns the beta link off in Admin).

## Status (2026-12-24, ส่งกำลังใจ target fix DEPLOYED: web + edge `api` v96, no migration)
Next new migration = 105. Edge `api` v96 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s82` (commit 63afe77); rollback refs, do not delete: `s81` (v95), `s80`. Web rollback: previous production deployment (before merge of `fix/spl018-other-target`).
`other_ally` Signature (SPL-018) is valid when another unit of the linked chain stands beside the target (a new Follow You next to a fused one can receive it); the confirm popup no longer shows "สวมใส่ให้" for it. Tests `tests/other-ally-two-holders.test.ts`.

## Status (2026-12-24, match jump-out / card names / action lag DEPLOYED: web + edge `api` v95, no migration)
Next new migration = 105. Edge `api` v95 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s81` (commit c1aa53c); rollback refs, do not delete: `s80` (v94), `s79`. Web rollback: previous production deployment (before merge of `fix/match-jumps-home`).
(1) Nothing but the match can be on screen while an online match runs (`pageShown`/`PAGEMARK` observer; add new menu pages' marks there, test `scripts/match-guard-e2e.cjs`); start screen's tap handler leak fixed. (2) Card names: themed Fusion result keeps HP/ATK (`defOf`); a card without numbers on the standard frame keeps its label off the stat plates; `scripts/card-names-e2e.cjs` checks all 240. (3) Lag: `rooms.act` returns `view`, client applies it (`applyRoom`), `ON.busy` + `#busy` sign; test `scripts/act-delay-e2e.cjs`.

## Status (2026-12-23, result screen on return + picture ban picker DEPLOYED, web only)
Edge `api` v94 unchanged, next new migration = 105. Web rollback: previous production deployment (commit 6150212).
(1) A seen online result screen closes when the player returns to the app (`overExit`, test `scripts/gameover-return-e2e.cjs`). (2) Friendly-room ban picker is a page of card pictures (`tnBanPage`).

## Status (2026-12-23, CSS hotfix + banners + room card limits + prize lock DEPLOYED: web + edge `api` v94, no migration)
Next new migration = 105. Edge via stub -> `edge-bundle.js` on `tmp-edge-bundle-s80` (commit 562447b); rollback refs, do not delete: `s79` (v93), `s78`. Web rollback: `dpl_ChbpKxs7PxhUvaJBHpoao88VLkwe` (has the CSS bug).
Owner "ทำทั้ง 2": friendly rooms take `maxLevel`, `maxEvoCards`, `banned` (<=30 ids, validated) with 3 presets; card prize locks while another human is in the room (`prizeLocked`). No migration; deploy = edge `api` + web. Test `tests/tournament-room-filters.test.ts`. Owner's banner art is in `assets/tournament/banner-a.webp` (portrait phones) and `banner-b.webp` (landscape/PC), used by the entrance button, hub hero and room header (same branch).

## Hotfix (2026-12-23, branch `fix/tournament-css-lost`)
The arena change cut the CSS of the tournament entrance button, hub, create screen and season hall (deployed broken; owner reported huge pictures on his phone). Restored. After changing tournament CSS, run `scripts/tournament-pages-e2e.cjs` as well as the arena script.

## Status (2026-12-23, Tournament Arena UI + match page DEPLOYED, web only; tournament switch is ON)
Rollback: previous Vercel deployment `dpl_3gHDuj2UmN9381J1L8fWz1h6vuFB`.
Web only (no migration, no edge change). New `assets/tournament/arena.css` (bump `?v=` when replaced); room = header/info panel/roster/docked actions; bracket = round headers, match cards, LIVE/watch, zoom; champion panel. Checked by `scripts/tournament-arena-e2e.cjs` (sizes 4-32, desktop + phone). Needs server work (not built, owner to decide): lobby spectators + count, private room code, Host-only mode + remove player, player avatars in bracket. Same day: competitors are moved to a two-player match page once per game (`TNSEEN`), any pair in the bracket opens `tnMatch` (watch when playing), leaving a match returns to the tournament. Owner asked about card bans for friendly rooms: level limit exists, ban list is admin-only (needs edge change, waiting for his answer). Owner 2026-12-23: prize rule stays as is (Epic+, not Coin); prize lock still undecided. Tournament switch is ON in production.

## Status (2026-12-23, tournament card prizes DEPLOYED: web + edge `api` v93 + migration 104)
Next new migration = 105. Edge `api` v93 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s79` (commit 4454cab); rollback refs, do not delete: `s78` (v92), `s77`. Merged `feat/tournament-card-prizes`. Full suite passed (4 shards). Rules in the card-prize section above. Host can change/take back the prize until start (owner not yet asked to lock it). Tournament switch still OFF.
- Rollback: cancel or finish prize rooms first, then edge s78 + previous Vercel deployment, then down migration 104 (returns held copies).

## Status (2026-12-23, tournament bots DEPLOYED: web + edge `api` v92 + migration 103)
Edge `api` v92 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s78` (commit 516555b); rollback refs, do not delete: `s77` (v91), `s76`. Merged `feat/tournament-bots`. Full suite passed (4 shards, 1131 pass, 1 skipped).
- Friendly rooms only: host adds bots (easy/normal/hard/random), fills empty places, removes them. Bots are `players.is_bot` rows created on first use (hidden from admin player list), use story library decks, may play any card; bot-vs-bot is decided at once (weights 1/2/3).
- Rollback: edge s77 + previous Vercel deployment, then down migration 103.
- NEXT: player card prizes (section above), owner approved.

## Status (2026-12-23, tournament bracket + starter-deck fix DEPLOYED: web + edge `api` v91, no migration)
Next new migration = 103. Edge `api` v91 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s77` (commit 55e5314); rollback refs, do not delete: `s76` (v90), `s75`. Tournament switch is still OFF (`/play?tournament=1` to preview).
- Friendly rooms: one random draw at start then a fixed two-sided bracket (`seedBracket`/`planBracket`, `drawFixed`); host starts with any count >=4 (all ready), empty places = BYE in round 1. Official events keep random-per-round. Arena background `assets/tournament/arena-bg.webp`.
- Players with no saved deck can ready up (starter deck); tournament game-over returns to the tournament.
- Next (owner 2026-12-23): bots in friendly rooms (host picks easy/normal/hard/random; bots count toward start; bot-vs-bot decided instantly; no bots in official events), then private room code + host rights, then lobby spectators. Spec notes on branch `docs/tournament-lobby-redesign`.

## Status (2026-12-23, draw pity + PC popups DEPLOYED: web + edge `api` v90 + migration 102)
Next new migration = 103. Edge `api` v90 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s76` (commit acadf00); rollback refs, do not delete: `s75` (v89), `s74`. Merged `feat/gacha-pity` + `fix/pc-popups`. Full suite passed (4 shards, 1107 pass, 1 skipped).
- Owner 2026-12-23 (players said free draws felt too stingy; small economy impact wanted): epic+ pity 30 -> 25 (`PITY_AT`), new rare-or-better guarantee every 10 draws (`RARE_PITY_AT`, `players.draw_rare_pity`). Price and Point income unchanged; pack draws use neither counter.
- PC: beginner tip docks on the left status box; confirm popups (`#ask`, `#eli`) larger on `body.pc`. Rollback: down migration 102 (after edge s75) + previous Vercel deployment.

## Status (2026-12-23, PC battle characters DEPLOYED, web only)
No migration, edge `api` v89 unchanged (next new migration = 102). Merged `feat/pc-characters`: `assets/lobby/char/vrcz-table.webp` (BALL/TOON/NU/ADD, owner's art) sits behind the board on `body.ingame.land.pc` as an `#app` background layer; logo moved to the top right. Phones unchanged. Targeted tests only (xss lint, vercel routes, asset plan: 134 pass). Rollback: deployment `dpl_3ASSXLYywN3C22UyXeo6B3P92XGa`. Open: confirm popup small on PC; beginner tip covers the characters.

## Status (2026-12-23, opponent hand + PC battle layout + page cache + in-game popups DEPLOYED, web only)
No migration, edge `api` v89 unchanged (next new migration = 102). Merged `feat/opponent-hand-backs` (includes `fix/history-page-pc`, `perf/page-cache`, `fix/ingame-popup`): enemy hand shown as upright card backs behind the board (`oppHand/ofPlace`; PC + portrait, not landscape phone); PC turn/hint boxes stacked above TURN PHASE on the left, logo centred at the top; rank/history/profile/shop show cached data instantly (`PGC/swr`); confirm/prompt replaced by in-game `uiAsk/uiInput`. Full suite (4 shards) passed: 1106 tests, 1 skipped. Rollback: deployment `dpl_9Cb6tRyPqMDTeaRRAWXQS8HrmCpg`. Owner queued next (not built): the four VRCZ characters seated behind the board on PC + move logo to the right side; open: popup box small on PC, beginner tip covers the logo.

## Status (2026-12-23, win popup fix + lighter first load DEPLOYED, web only)
No migration, edge `api` v89 unchanged (next new migration = 102). Merged `fix/win-popup-stack` (game over calls `endClear()`: removes `#bigpop`/`#lft`/effects; `showPop`/`resPop`/`abilityFx` are no-ops after `ENDED()`) and `perf/load-speed` (new .webp copies of logo, button frames, nav icons, event banners, arena floor; `Cache-Control` 1 day + stale-while-revalidate on `/assets/*`, so replace images under a new name or `?v=`). First load 3.84 -> 2.53 MB (local, uncompressed). Vercel region is now `sin1` (owner moved it; Supabase `ap-southeast-1`). Rollback: deployment `dpl_A43iSXQJnm6X5ZdDF85Jq9B4MpS5`. Owner queued next: smoothness in play, UX/UI of battle screen and other pages; PC layout remaining.

## Status (2026-12-22, PC layout mode first pass DEPLOYED, web only)
No migration, edge `api` v89 unchanged (next new migration = 102). Merged `feat/pc-layout`: `fit()` in play.html toggles `body.pc` (landscape + width>=1100 + height>=620 + `(pointer:fine)`); first rule set `body.ingame.land.pc` widens `.hint`/`.bn` to 700px (2 lines, no longer covers the enemy field). Phone/tablet unchanged. NOT done: bigger board/hand on PC, lobby + other pages (owner chose in-game first, then all pages). Rollback: previous Vercel deployment.

## Status (2026-12-22, room/quick/join deck-ids fix DEPLOYED, web only)
No migration, edge `api` v89 unchanged (next new migration = 102). Merged `fix/room-deck-ids`: create room / quick match / join sent `[null x40]` (`myIds().map(c=>c.id)` on ids) since f3df6d4 (2026-12-21) -> "รูปแบบเด็คไม่ถูกต้อง". Now `deckIdsOrStarter()` in play.html; test `tests/play-deck-ids.test.ts`. Rollback: previous Vercel deployment `dpl_8dANNpBFACFaqgjarz3CtpgRxWuB`.

## Status (2026-12-22, equip (ติดตัว) cards DEPLOYED: web + edge `api` v89 + migration 101)
Next new migration = 102. Edge `api` v89 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s75` (commit 8fd3434); rollback refs, do not delete: `s74` (v88), `s73`. Merged `feat/equip-cards`.
- New Signature subtype `op:'equip'` (spell, `who:'ally'`, stat atk/def/hp, <=3 ops): cast in main phase -> face-up in a back-row slot bound to the unit (`back[i].equip` = unit uid); numbers applied by `refreshAuras` while the unit is on the field; card goes to graveyard when the unit leaves; 1 equip per unit; shares the 1-Signature-per-turn quota; survives Evolution/Fusion (`moveEquip`); `wipe_trap` and SPL-010 skip equip cards. UI: 🗡 on the unit, "ติดตัว" badge on the back card, hand card gray when back row full.
- Migration 101 = 5 pilot cards SPL-088..092 (Copter, Relic Keeper, Alpha Mother, Wolf Cub, Forest Seeker), NOT in draw/shop, placeholder art (copies of character art). Sim 80 games/char: 40-52%. Not browser/phone tested. Generator `scripts/build-equip-pilots.py`. Rollback: down migration 101 + previous Vercel deployment + edge s74.

## Status (2026-12-22, card text round 2 + revive pick DEPLOYED: web + edge `api` v88 + migration 100)
Next new migration = 101. Edge `api` v88 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s74` (commit b4cda5d); rollback refs, do not delete: `s73` (v87), `s72`. Merged `fix/card-text-round2` + `feat/revive-pick`.
- Migration 100 = display text only: SPL-079/087 "สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง N"; TRP-023/046..049/073 say the ally is the lowest HP/maxHP one "(ระบบเลือกให้)".
- Revive effects (SPL-078, SPL-080, TRP-064, TRP-070) now ask the owner which Lv.15 character to take from the graveyard (`TargetInfo.kind 'revive'`, interactive games only; one candidate = no question; sims/tests keep newest). Tests `tests/revive-pick.test.ts`; full suite 126 files / 1095 pass. Not browser-tested on a phone. Design draft for equip (ติดตัว) Signature cards on branch `docs/equip-cards` (not merged). Rollback: down migration 100 + previous Vercel deployment `dpl_GbH7eLCRh2ttBHX8LVRrnKNPq1gf` + edge s73.

## Status (2026-12-22, SPL-018 card text DEPLOYED: web + migration 099, edge `api` v87 unchanged)
Next new migration = 100. Merged `fix/spl018-text`: ส่งกำลังใจ (SPL-018) text now says one chosen other ally gets ATK 30 and DEF 14 until end of turn (display text only; engine unchanged). Rollback: down migration 099 + previous Vercel deployment.

## Status (2026-12-22, hand lift + attack-cancel + skill prompt + other-ally target + animation toggle DEPLOYED, web only)
No migration, edge `api` v87 unchanged (next new migration = 099). Merged `feat/hand-card-lift`, `fix/attack-cancel-reselect`, `fix/other-ally-target`, `fix/anim-toggle-no-toast` (main c679db0).
- Tapped hand card lifts + thin gold side glow (`.hsel`, `HSEL`; landscape uses `SELD`). Attack popup "ไม่ทำ" leaves attack mode and clears selection (re-pick any own unit). Skill-ready bar `#skp` (`skPrompt()` in the render hook): "ใช้สกิล" / "ไว้ก่อน" for own units with `u.pend`, once per unit; field menu entry stays.
- Bug fix: `other_ally` spells (e.g. ส่งกำลังใจ SPL-018) offered only the linked character after the Signature ally-link change; client `mode.sup='other'` now offers the other units (client only, engine was right). Animation button no longer pops a toast over the field (label updates in Settings). e2e: `scripts/{hand-lift,skill-prompt,other-ally-target}-e2e.cjs`. Rollback: previous Vercel deployment `dpl_Bt8hHzz6bKb8qgcRS7GndsBEBu5a`.

## Status (2026-12-22, quiet turn/phase notices DEPLOYED, web only)
No migration, edge `api` v87 unchanged (next new migration = 099). Merged `fix/quiet-phase-notice`: `NC.ingest` in play.html drops the `turn_start` (⏳) and `phase_battle` (⚔️) notices (header + TURN PHASE box already show them; engine events/log untouched). Other notices unchanged. Idea if still noisy: Settings option for notice level. Rollback: previous Vercel deployment `dpl_2sxJ4bACfGEJ6gBcNPep2xTKAFVb`.

## Status (2026-12-22, animation tiers + adaptive performance + board prefetch DEPLOYED, web only)
No migration, edge `api` v87 unchanged (next new migration = 099). Merged `feat/anim-tiers` (Ball's plan, section 7 of `docs/ux-ui/GAME-ANIMATION-AUDIT-AND-P0-PLAN.md` on branch `docs/animation-audit`, still unmerged). `src/engine/anim-queue.ts`: job `tier` quick/standard/cinematic (caps 400/900/2000 ms), `PRIO` classes, catch-up (3+ waiting: cinematic cut to 900, others halved), `skipCinematic()` (any tap ends a running evolve/fuse effect and removes the Lv.70/99 overlay), `perf` option (low device = standard/cinematic x0.6). `src/engine/perf-governor.ts`: FPS sampled only while animations play, 3 slow (<40) seconds in a row = one tier down (high>mid>low) via `VGFX.manual`, never up in a match, reset at match start (`XPV`, `xpReset` in play.html). `src/engine/asset-plan.ts` + `prefetchBoard()`: idle prefetch of the 2 most common element board arts of the player's cards at match start (skipped on data saver / non-4g). Lift-card confirm screens are NOT on the queue (they wait for the player). e2e `scripts/anim-tiers-e2e.cjs`; full suite 125 files / 1091 pass. Not done: real phone, load-time metrics events (needs analytics allowlist = edge deploy). Rollback: previous Vercel deployment `dpl_35EqR5fLRVnLLLCm1EoBkkEZAdZG`.

## Status (2026-12-22, animation P0 steps 3-6 DEPLOYED, web only)
No migration, edge `api` v87 unchanged (next new migration = 099). Merged `release/anim-p0-rest` (= `feat/anim-p0-destroy|attack|numbers|negate`). Destroyed unit ghost fades/greys to the graveyard pile; attacker lunge (full level only) + attacker marker; neutral "heavy hit" (damage >= 30) replaces the old inferred "crit"; HP/ATK/DEF/LP numbers tween and LP bars slide (full level only); duplicate damage floats merged; new `negate` effect for `attack_cancelled`/`evolve_cancelled`/`trap_negated`, shield for `protect`. All obey Animation full/reduced/off (`vcz_anim`), presentation only. e2e: `scripts/anim-{motion,attack,numbers,negate,setting}-e2e.cjs` (local, write output to files). Plan doc section 7 (Ball's 3 speed tiers, priority/queue/adaptive/asset loading) on branch `docs/animation-audit`, not merged; next steps there wait for the owner. Rollback: previous Vercel deployment `dpl_6UjHpCaQrPyEbEv7yzukrDSEjxqD`.

## Status (2026-12-22, Signature ally-target link DEPLOYED: web + edge `api` v87, no migration)
Next new migration = 099. Edge `api` v87 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s73` (commit 70c2cfb); rollback refs, do not delete: `s72` (v86), `s71`. Merged `fix/signature-target-link`.
- Owner 2026-12-22: Signature spells whose target is `ally` can only target a unit of their linked chain (incl. fused chains): `castSupport` rejects others, `legalActions0`/bot and play.html highlight obey (`chainsOf` exported). `enemy`/no-target spells unchanged; `other_ally` unchanged. Tests `tests/signature-target-link.test.ts`. Balance sim NOT re-run. Rollback: previous Vercel deployment + edge s72.

## Status (2026-12-22, animation P0 step 2 DEPLOYED, web only)
No migration, edge `api` v86 unchanged (next new migration = 099). Merged `feat/anim-p0-card-motion`: `cardMotion()` in play.html (called after `render` via the vgEnter wrapper) diffs hand count + field uids between renders and flies overlay ghosts (`motFly`, queue lane `par`, real card hidden until landing, settle restores): draw deck->hand (own + enemy), summon hand->board. Skipped when a unit vanished in the same render (evolve/fuse/bounce) so no wrong animation. Browser check `scripts/anim-motion-e2e.cjs`. Next = step 3 (destroy -> dissolve + slide to graveyard). Rollback: previous Vercel deployment.

## Status (2026-12-22, animation P0 step 1 DEPLOYED, web only)
No migration, edge `api` v86 unchanged (next new migration = 099). Merged `feat/anim-p0-controller`: pure `src/engine/anim-queue.ts` (`VCZE.animQueue`: priority, per-job cap, skip, dedupe by event id, levels, settle always called; tests `tests/anim-queue.test.ts`, browser check `scripts/anim-setting-e2e.cjs`). Setting "Animation: เต็ม/ลดลง/ปิด" (`vcz_anim`, replaces Eco; old `vcz_eco=1` = off; OS reduce-motion = reduced; `animLevel/applyAnim`, body `anim-red`). `battleFx` plays via `ANQ`. Owner rule: no animation for things the game lacks (e.g. no Crit). Plan: `docs/ux-ui/GAME-ANIMATION-AUDIT-AND-P0-PLAN.md` (branch `docs/animation-audit`), next = step 2 (draw flight + hand->board slide). Rollback: previous Vercel deployment.

## Status (2026-12-22, press-to-use skills + themed Fusion fixed stats + lift picker fit DEPLOYED: web + edge `api` v86, no migration)
Next new migration = 099. Edge `api` v86 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s72` (commit 164e071); rollback refs, do not delete: `s71` (v85), `s70`. Merged `feat/fusion-fixed-stats` + `fix/lift-pick-landscape-fit`.
- Skills (owner 2026-12-22): summon/evolve abilities (`on_summon`/`on_evolve`) wait for the owner: engine option `manualSkill` (set by rooms.ts and play.html bot games/challenge; NOT tutorial, card-test, balance sim), `Unit.pend`, action `{t:'skill',slot}`, bot presses first (`skTry` stops loops), field unit menu "✨ ใช้สกิล", ✨ badge. Other triggers stay automatic. Rooms already running keep auto. Tests `tests/manual-skill.test.ts`.
- Themed Fusion: named character is always the top card (`FUSION_TOP`), so result stats/element are fixed whatever order is picked.
- Lifted card picker fits whole card in landscape phones. Rollback: previous Vercel deployment + edge s71.

## Status (2026-12-22, deck editor pack filter DEPLOYED, web only)
No migration, edge `api` v85 unchanged (next new migration = 099). Merged `feat/deck-pack-filter`: deck editor has a "แพ็ก" row with "🐺 Follow You" chip (`COLPK`, `loadPk()` reads pack ids from `GET /api/play/draw` pool; `PKS` Set); searching "follow you" / "follow-you" lists the whole pack (`PKQ`). Only the follow-you pack exists. Rollback: previous Vercel deployment. Also 2026-12-22: owner granted 50,000 Coin to player "ตูน" (ledger `admin_grant`).

## Status (2026-12-22, lifted-card flows + effects DEPLOYED, web only)
No migration, edge `api` v85 unchanged (next new migration = 099). Merged `feat/lift-card-confirm`: summon/set/cast/evolve/fuse confirm lifts the card(s) to screen centre with per-type effects (`liftPop` `cards/sep/fx/pick`, `liftFx`); Fusion shows both cards then merge flash; Evolution card in hand has "ใช้การ์ดวิวัฒนาการ" (`evoPick`/`evoSac`: pick unit, pick sacrifices, confirm); spells with targets pick from the lifted card (`castPick`, skipped in fast mode); Signature shows card + partner with border lightning coloured from the art (`artColor`, `sgl`, `sigField`); board spells send element-coloured beams (`beams`, `BELC`); `ability` events show a glow + text (`abilityFx`). Rollback: previous Vercel deployment.

## Status (2026-12-22, themed Fusion lock + result cards DEPLOYED: web + edge `api` v85 + migration 098)
Next new migration = 099. Edge `api` v85 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s71` (commit f86c022); rollback refs, do not delete: `s70` (v84), `s69`, `s68`. Merged `feat/themed-fusion-lock` + `feat/fusion-result-card`.
- Themed Fusion FUS-002..005 work ONLY with their own pair (`themedPairOk`; bot skips other pairs), bottom card 50% (`THEMED_FUSION.bottomPct`; plain Fusion stays 30%), bonus HP+20/ATK+6/DEF+2. Migration 098 = card text only (also fixes plain Fusion text 50% -> 30%).
- On a themed fuse the unit's card becomes a result card (`FUSION_RESULT` in game.ts: FUSR-002 Follow You Sovereign, FUSR-003 Moonfang Bloodmoon, FUSR-004 Alpha Mother Queen, FUSR-005 Forest Seeker Warden). Not a DB card, not in any deck; stats = computed stats; top card's element/chain/abilities; on death the two original cards go to the graveyard. Art `assets/cards/FUSR-00x.jpg` = copies of FUS-00x art (owner OK'd using these). `BY` in play.html gets the 4 entries (client only). Names are in code (renaming = web + edge deploy). Rollback: previous Vercel deployment + edge s70 + down 098.

## Status (2026-12-22, Season-1 polish DEPLOYED, web only)
No migration, edge `api` v84 unchanged (next new migration = 098). Merged `feat/season1-polish`: quick match waiting >30 s offers "สู้กับบอท" (`botOffer`, leaves room then `start()`), "more" page 3 columns (placeholder notifications tile removed), lobby difficulty chips moved above the Play medallion, bigger ranking text, Coin hint mentions purchase via Universe. Owner decisions 2026-12-22: Season 1 starts 1 Jan 2027 (calendar month, first claim 1 Feb); Coin is sold by QR payment + slip in Line/Discord ticket, opens only after the game joins VAreCrazy Universe (no purchase system built); remaining Lv.40+ forms wait for Season 2; `season_rewards` v2 stays OFF. Flaky test: `tests/pvp-history.test.ts` ("failed requests are not counted...") failed once in a shard, passes alone. Rollback: previous Vercel deployment.

## Status (2026-12-21, lobby draw hub link + duplicate cleanup DEPLOYED, web only)
No migration, edge `api` v84 unchanged (next new migration = 098). Merged `feat/lobby-draw-link`: `goTo('draw')` / `PVRE.draw` now open Shop packs tab (`SHCAT='packs';shop(40)`) = hub of both draws; Events carousel no longer has the Story slide (hidden `.ev0` placeholder keeps Admin slides working); landscape lobby removed duplicates: bottom "เริ่มเรียน" button (guide button stays), "⋯ เพิ่มเติม", profile/deck/shop shortcut buttons, currency in id card. Portrait lobby untouched. Rollback: previous Vercel deployment.

## Status (2026-12-21, shop pack banners DEPLOYED, web only)
No migration, edge `api` v84 unchanged (next new migration = 098). Merged `feat/pack-banner`: Shop "สุ่ม/แพ็ก" entries are banner cards (`.pkb`): Follow You = Story cover art + 4 featured cards fanned (`packFan`, top tier first), normal draw renamed "สุ่ม · แท่นอัญเชิญการ์ด" with altar art + 5 featured cards. Banner art `assets/shop/pack-*.webp`; `.pkfan` excluded from `vgScan`. Rollback: previous Vercel deployment.

## Status (2026-12-21, related-card links for themed Fusion DEPLOYED, web only)
No migration, edge `api` v84 unchanged (next new migration = 098). Merged `feat/related-cards-link`: card detail "related cards" now links Fusion cards FUS-002..005 to their character pair and each of those characters back to its themed Fusion card (`TFUS` map in play.html, mirrors `THEMED_FUSION` in game.ts; keep both in sync). Rollback: previous Vercel deployment.

## Status (2026-12-21, pack draw page unified + Point draw DEPLOYED: web + edge `api` v84, no migration)
Next new migration = 098. Edge `api` v84 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s70` (commit af8cc0c); rollback refs, do not delete: `s69` (v83), `s68`. Merged `feat/pack-point-draw` + `feat/reveal-detail-side`.
- Follow You pack now uses the normal draw page (`drawView(msg,PK)`; `packView` is a wrapper): Point draw 200 Point = 1 card from the 40-card pack pool only (`PACKS_SRV.points`, body `{pack,pay:'point'}`, no pity), Coin pack 100 Coin = 20 cards unchanged. Result page uses the draw-room layout with back buttons; card reveal shows the framed card + detail panel on the right in landscape. Rollback: previous Vercel deployment + edge s69.

## Status (2026-12-21, themed Fusion bonus DEPLOYED: web + edge `api` v83 + migration 097)
Next new migration = 098. Edge `api` v83 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s69` (commit 8268c54); rollback refs, do not delete: `s68` (v82), `s67`. Merged `feat/fusion-themed-bonus`.
- Fusion cards FUS-002..005 used with exactly their own pair (Follow You+Copter, Wolf Cub+Moonfang, Alpha Mother+Alpha Hound, Forest Seeker+Relic Keeper) add HP+10/ATK+3/DEF+1 on top of the pair bonus (`THEMED_FUSION`, `themedFusionBonus` in game.ts; owner 2026-12-21 chose the small option). Plain Fusion and other pairs unchanged. Migration 097 = card text only. Tests `tests/themed-fusion.test.ts`. Rollback: down 097 + previous Vercel deployment + edge s68.

## Status (2026-12-21, Follow You pack page fix + real art DEPLOYED, web only)
No migration, edge `api` v82 unchanged (next new migration = 097). Merged `fix/follow-you-pack-page` + `feat/follow-you-pack-art`: pack page uses the draw-page layout (`drl`/`drr`), visible "‹ กลับ" button, new "สุ่ม 1 ใบ · 100 Point" (shared pool, NOT pack-only; owner may want pack-only = server change), 20-card Coin pack unchanged. The 38 new pack cards now have Figma AI art (Story style, 1024 crop to 560x547 jpg in `assets/cards/`); the 6 earlier Lv.15 characters untouched by owner order. Rollback: previous Vercel deployment.

## Status (2026-12-21, Follow You Collection pack DEPLOYED: web + edge `api` v82 + migration 096)
Next new migration = 097. Edge `api` v82 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s68` (commit 15743cf); rollback refs, do not delete: `s67` (v81), `s66`. Merged `feat/follow-you-collection`. Migration 096 was applied to production in 4 parts (096a-d, same SQL).
- 40 cards with `cards.pack='follow-you'`: 10 new Lv.15 characters (COPTER, ALPHA-MOTHER, WOLF-CUB, FOREST-SEEKER, RELIC-KEEPER, DISCIPLE, MOONFANG, CLOAKED-COPTER, ALPHA-HOUND, MAP-KEEPER; no Evo, Fusion only), 10 Signature (SPL-075..079, TRP-064..068), 8 generic spells SPL-080..087, 6 generic traps TRP-069..074, 4 Fusion FUS-002..005, plus FOLLOW-YOU-015 and SPL-018 (SPL-018 now also in the draw pool, uncommon). All in_draw (shared Point draw 100 Point = 1 card; Story/Adventure rare draw uses the same pool).
- Pack: `POST /api/play/draw {pack:'follow-you'}` = 100 Coin (`vrcoin`) -> 20 cards from the pack only, at least 1 rare+ (Claude addition), ledger `pack`/`pack_card`; `PACKS_SRV` in economy.ts; play.html `packView()` in Shop "สุ่ม/แพ็ก".
- New engine ops `revive` (latest Lv.15 non-form from graveyard to hand) and `bounce` (enemy unit back to hand; trap bounce cancels the attack). Sim (60 games/char): 42-55%. Generator `scripts/build-follow-you-pack.py`. Art is PLACEHOLDER (Figma AI ~38 images with Story Mode style not done, owner not yet approved credits). No Story duel decks for the new characters. Rollback: down migration 096 + previous Vercel deployment + edge s67.

## Status (2026-12-21, 6 new Lv.15 characters DEPLOYED: web + migration 095, edge `api` v81 unchanged)
Next new migration = 096. No edge change (edge reads the DB; rollback refs unchanged: `s67` = v81). Merged `feat/new-chars-6`.
- NOTE (Gale Ranger, wind 82/32/9, team-lightning), LEGO (Soldier, earth 88/24/15, team-iron-guild), MELODY (Alchemist, alchemy 80/28/12, team-moon), NENE (Brawler, earth 95/28/10, team-sun), KK (Potion Sage, alchemy 85/25/13, team-north), CAT (Wind Rogue, wind 78/34/6, team-wanderer). Each has 1 ability, 1 Signature (SPL-072/073/074, TRP-061/062/063, real Figma AI art), Fusion partner (im'Grape, Norman, Skyra, Miki, Lordnam, Pikachu (Claude pick)), 2 Story combo rows, 3 Story enemy decks (`<chain>-easy|normal|hard`). All in draw pool (Note uncommon, rest common).
- Sim (60 games/char): NOTE 57, NENE 53, MELODY 52, LEGO 50, CAT 48, KK 40 (band 38-59). Generator `scripts/build-new-chars-6.py`. KK art shows black hair (owner wrote white).
- Rollback: down migration `095_new_chars_6.down.sql` + previous Vercel deployment.

## Status (2026-12-21, TAN grave search + effect messages DEPLOYED: web + edge `api` v81 + migration 094)
Next new migration = 095. Edge `api` v81 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s67` (commit c37aa47); rollback refs, do not delete: `s66` (v80), `s65`, `s64`. Merged `fix/tan-thomas-teamsun`.
- TAN-015 `search_evo` takes an Evolution card from the main deck first, else from the graveyard (owner 2026-12-21; once per game; migration 094 changes only the display description). Team skills now report what really happened (heal LP real amount / "LP เต็ม", wanderer cut "ลดดาเมจ N", moon draw "มือเต็ม การ์ดลงสุสาน"/deck empty). Heal abilities with no hurt target are not used up. Play page warns (`fbWarn`) when the selected deck is unusable and the starter deck is used. Spell "แผนค้นหาวิวัฒนาการ" still top 3 of deck only (owner has not decided). Full suite 1046 pass after fixing stale `tests/story-switch.test.ts`. Not simulated: TAN balance (bounded: 1 extra card per game).

## Status (2026-12-21, landscape-only prompt + auto full screen DEPLOYED, web only)
No migration, edge `api` v80 unchanged (next new migration = 095). Merged `feat/landscape-only`: portrait phones (width <= 900) see `#rot` "กรุณาหมุนจอเป็นแนวนอน" overlay; button `#rotx` "ใช้แนวตั้งไปก่อน" sets localStorage `vcz_portrait`=1 (temporary opt-out; portrait code is NOT removed yet, owner plan: remove after about a week of no complaints). Landscape phones enter full screen on the first tap (`pointerup` handler near `toggleFs`; stops re-entering once the user leaves full screen with the button, `__fsOff`). iPhone Safari has no Fullscreen API. Rollback: previous Vercel deployment.

## Status (2026-12-20, play modes DEPLOYED, web only)
No migration, edge `api` v80 unchanged (next new migration = 094). Merged `feat/play-modes`: Settings button `#spm` cycles `PM()` (localStorage `vcz_pm`: normal | guide | fast). guide = all confirms ON + first-game summary; fast = all confirms OFF, green button helper ON, tap hand card with one possible action = do it, tap own unit with a lone target (or empty enemy field) = attack at once. No stored value: first 3 bot games (and no PvP) = guide, else normal (old behaviour). After game 3 the game-over screen asks once ("เล่นคล่องแล้ว? เปลี่ยนเป็นโหมดเร็ว", `pmAsk`, flag `vcz_pmask`). Rollback: previous Vercel deployment.
- 2026-12-20 later: in-game shield button (`#cfq` portrait, `#mcf` landscape menu) now switches play mode: shield ON = guide (confirms), OFF = fast (no taps beyond the action). Merged `feat/shield-mode`.

## Status (2026-12-20, optional green-button direct attack DEPLOYED, web only)
No migration, edge `api` v80 unchanged (next new migration = 094). Merged `feat/smart-action-button`: Settings toggle "🟢 ปุ่มเขียวช่วยโจมตีตรงๆ" (`vcz_sb`, default OFF; `sbOn/sbState/sbGo` in play.html). ON + my battle phase + enemy field empty + an attack-ready unit: big green `#nx` reads "⚔ โจมตีผู้เล่นโดยตรง" and attacks the player (uses the selected unit, else the first ready one; still asks confirm if attack confirm is on). Otherwise the old phase/end-turn button. Owner idea not built: skip-confirm shortcut. Rollback: previous Vercel deployment.

## Status (2026-12-20, season rewards v2 DEPLOYED, switch OFF: web + edge `api` v80, no migration)
Next new migration = 094. Edge `api` v80 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s66` (commit a34697e); rollback refs, do not delete: `s65` (v79), `s64`, `s63`. Merged `feat/season-rewards`.
- Flag `season_rewards` in `feature_flags` (no row = OFF; Admin page "🏅 รางวัลซีซัน เปิด/ปิด", `GET/PUT /api/admin/season-rewards`). OFF = old monthly Point-by-tier rule. ON = claim needs >=20 rewarded PvP matches in that season (`SEASON_V2.minMatches`), and the top tier (เพชร) also gets one rare-tier card (ledger `season_card`; duplicate at cap -> `DUP_REFUND.rare` Point). Tests in `tests/first-win-season.test.ts`. Owner cancelled weekly missions (2026-12-20). Owner may retune Point numbers.

## Status (2026-12-20, card detail landscape fit DEPLOYED, web only)
No migration, edge `api` v79 unchanged (next new migration = 094). Merged `fix/detail-landscape-fit`: in landscape `.dtl .dtc` card column is `height:calc(100dvh - 84px)` and the SVG uses `aspect-ratio:1023/1538;height:100%` so the whole card shows (was cropped at the bottom). Checked 667x375, 740x360, 844x390, 1280x720. Rollback: previous Vercel deployment.

## Status (2026-12-20, smart deck fill + corner menu + collection/missions UX DEPLOYED, web only)
No migration, edge `api` v79 unchanged (next new migration = 094). Merged `feat/ux-round-1220b`: deck editor "✨ เติมให้ครบ" (`fill()`) = ~55% characters (top-2 element weighted), balanced spell/trap, Evolution/Fusion/Signature only when usable, summary toast; short landscape pages without frame (`#md:not(.pg)`) hide bottom nav and use corner `#mnb` + `#mnm` menu (red dot); collection checkbox `#cms` "ยังไม่ครบ 3 ใบ" (`COLMS`) + "ฟรี +N" badge; missions "รับทั้งหมด" (`#mxall`, existing claim endpoints). Not done: weekly missions, friends ranking tab (need server/economy approval). Rollback: previous Vercel deployment.

## Status (2026-12-20, landscape no-bottom-nav + red dots DEPLOYED, web only)
No migration, edge `api` v79 unchanged (next new migration = 094). Merged `feat/landscape-no-bottom-nav`: `body:not(.ingame) #md.on.pg .nav{display:none}` (wide landscape frames keep the top nav only); shop hides category + element filters behind "แสดงตัวกรอง" when `lobbyWide()`; red dots (`.bdg`, `BDG`, `bdgRefresh/bdgApply`) for claimable missions/login bonus (`[data-mis]`, `[data-nav=more]`) and free daily draw (`[data-nav=shop]`, top-nav shop plate), refreshed at most every 20 s; deck editor shows an element-ratio bar (`.dce`). Not built: auto-fill deck button. Rollback: previous Vercel deployment.

## Status (2026-12-20, draw page redesign + free daily draw DEPLOYED: web + edge `api` v79 + migration 093)
Next new migration = 094. Edge `api` v79 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s65` (commit a535c01); rollback refs, do not delete: `s64` (v78), `s63`, `s62`. Merged `feat/draw-landscape-layout`.
- Landscape draw page: left column (buttons, collection/pity bars, tier counters, featured, recent history), right grid fills the screen; no bottom nav. Default filter "ยังไม่มี", "ใหม่" badge, star wishlist (localStorage `vcz_draw_wish`), skip-animation option for x10 (`vcz_draw_skip`), history `vcz_draw_hist`.
- Free daily draw: `players.free_draw_day`; `POST /api/play/draw {times:1,free:true}`, once per Bangkok day, price 0, ledger `draw_free`, same pool/pity, duplicate refund still paid (owner may retune). `GET /api/play/draw` returns `freeAvailable`. Tests `tests/free-daily-draw.test.ts`. Rollback web: previous Vercel deployment.

## Status (2026-12-20, result popup OK button DEPLOYED, web only)
No migration, edge `api` v78 unchanged (next new migration = 093). Merged `fix/result-popup-button`: in landscape (max-height 560) the battle popup grid has rows `auto 1fr auto`; fighter cards (`.vsr`) and log (`.vx`) scroll inside their cells so the OK/confirm button stays pinned bottom-right; `#lft.res` top padding 4px there. Rollback: previous Vercel deployment.

## Status (2026-12-20, icon-only target labels DEPLOYED, web only)
No migration, edge `api` v78 unchanged (next new migration = 093). Merged `fix/target-label-icon`: target-selection labels in `elovSync` are now 26px round icon badges (`span.tgl`: attack, cast, pick) so they no longer overlap when many targets. Rollback: previous Vercel deployment.

## Status (2026-12-20, in-game deck viewer DEPLOYED, web only)
No migration, edge `api` v78 unchanged. Merged `feat/deck-viewer`: tap own deck pile (landscape `[data-dk]`) or portrait button `#dkb` -> `deckView()` lists remaining own-deck cards grouped with x count, sorted by type/level/name (not draw order); detail back-nav via `z==='dk'`. Enemy deck stays hidden. Rollback: previous Vercel deployment.

## Status (2026-12-20, landscape attack popup DEPLOYED, web only)
No migration, edge `api` v78 unchanged. Merged `fix/atk-popup-landscape`: `@media(orientation:landscape) and (max-height:560px)` makes `#lft.vs` a 2-column grid (cards left; log + buttons right) so the attack confirm popup needs no scrolling (checked 844x390, 740x360, 667x375). Rollback: previous Vercel deployment.

## Status (2026-12-20, attack/result popup fix DEPLOYED, web only)
No migration, edge `api` v78 unchanged (next new migration = 093). Merged `fix/attack-popup-stack`: result popup (`resPop`) is a non-blocking top bar (`#lft.res`), auto-closes in 5 s, stale results are cancelled by token `RTK` when a new attack/`atkPop` starts; centre pop-ups are appended into an open battle modal instead of stacking. Rollback: previous Vercel deployment.

## Status (2026-12-20, Adventure/Story deck banner DEPLOYED, web only)
No migration, edge `api` v78 unchanged (next new migration = 093). Merged `feat/adventure-deck-banner`: deck list + deck editor opened from Adventure/Story deck prep show a gold banner "จัดเด็คสำหรับ Adventure/Story" (enemy name) with a big "‹ กลับไปด่าน" button (`stBanner`, `#abk2`). Rollback: previous Vercel deployment (status 2026-12-20 docs commit 9a59fc6).

## Status (2026-12-20, real card names + search-top3 notice + target highlight DEPLOYED: web + edge `api` v78, no migration)
Next new migration = 093. Edge `api` v78 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s64` (commit 02d7a45); rollback refs, do not delete: `s63` (v77), `s62` (v76). Web: merged `fix/search-top3-feedback`, `feat/real-card-name`, `feat/target-highlight`.
- Characters show the REAL card name (`evolution_chains.name`, e.g. TAN) via `CardDef.chainName`; class (Dev Sumoner) stays the subtitle. Spell "แผนค้นหาวิวัฒนาการ" now says why nothing was found. Landscape target selection: `body.tgsel` dims non-targets, pulsing outline, floating label (`#elov .tgl`).
- Known: 2 tests in `tests/story-switch.test.ts` fail on main (features now also return `adventure`); not fixed.

## Status (2026-12-19, search-Evolution notice + Evo/Fusion tabs DEPLOYED: web + edge `api` v77, no migration)
Next new migration = 093. Edge `api` v77 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s63` (commit 753d7c0); rollback refs, do not delete: `s62` (v76), `s61` (v75), `s60`. Web: merged `fix/evo-tab-missing` + `fix/search-evo-feedback`.
- Search-Evolution abilities (TAN-015 Dev Sumoner etc.) now show why nothing was found ("ค้นไม่เจอ: ไม่มีการ์ด Evolution เหลือในเด็คหลัก" / "ค้นไม่ได้: มือเต็ม") and are not used up. Collection has an Evo/Fusion tab; beginner deck builder shows Evolution/Fusion chips. Finding: 35 of 42 Lv.15 characters have NO Lv.40 form in the DB (Dev Sumoner/chain TAN included; 7 have Lv.40, 3 have Lv.70, none Lv.99) -> "วิวัฒนาการไม่ได้" is correct for them; owner must design the forms.

## Status (2026-12-18, Adventure analytics + switch ON: web + edge `api` v76, no migration)
Next new migration = 093. Edge `api` v76 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s62` (commit 2c2ac3b); rollback refs, do not delete: `s61` (v75), `s60` (v74), `s59`. Owner turned the Adventure switch ON for everyone (flag `adventure` in `feature_flags`, 2026-12-18; Admin page can turn it off again).
- Events `adventure_guide_picked`, `adventure_stage_started`, `adventure_stage_result` (outcome, turns), `adventure_boss_defeated` with props `stage` (duel id like `a1-03`, tutorial stages `1-01`) and `guide`. Query in `docs/ux/funnel-queries.sql`. Next: read real data after players try it.

## Status (2026-12-18, Adventure Region 2 + Admin switch DEPLOYED: web + edge `api` v75, no migration)
Next new migration = 093. Edge `api` v75 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s61` (commit 3219a40); rollback refs, do not delete: `s60` (v74), `s59` (v73). Web: merged `feat/adventure-region2`.
- Admin page "Adventure เปิด/ปิด" (super_admin; `GET/PUT /api/admin/adventure`, flag `adventure` in `feature_flags`, no row = OFF, exposed in `/api/play/features`). Client-only gating (`advon` class); `/play?adv=1` still previews while OFF. Switch is OFF until the owner flips it.
- Region 2 "Battle Frontier": 2-01/2-02 reuse tutorial chapters 2/3 (no dedicated counterattack chapter), duels a2-03 LINLADA, a2-04 MELON, a2-05 BACKJI, a2-06 boss BADGUY (`BADGUY-015`, +20 ATK vs lower-HP targets) with the same first-clear card reward. Region 2 unlocks after GUIDETEN. Client regions: `ADV_R`, `advRegion`, tabs `.adv-rt`. Map art is reused from Region 1.

## Status (2026-12-18, Adventure Region 1 DEPLOYED: web + edge `api` v74, no migration)
Next new migration = 093. Edge `api` v74 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s60` (commit 9b1360d); rollback refs, do not delete: `s59` (v73), `s58`, `s57`. Web main 6c97fb1; web rollback: previous deployment before `dpl_3mLbQxF3m8YH9CiLhjLmvKuvP6CB`.
- Adventure "The Lost World" (script id `adventure`, `db/story/adventure.json` built by `scripts/build-adventure-script.py`, hidden from Story select). Lobby button gated by `?adv=1` (localStorage `vcz_adv_on`, CSS `[data-adv]`), NOT public yet. Region 1 = 6 stages (1-01/1-02 = tutorial chapters, 1-03..1-05 easy plain-deck bots, 1-06 boss GUIDETEN `1GOKU-015`). Server forces easy tier. First boss clear = +1 boss Lv.15 card (ledger `story_card`; at cap -> `DUP_REFUND` Point, `story_card_refund`). Guide (Toon/Nu/Add/Ball) in localStorage, art `assets/adventure/guides/`, face changes every ~1.8 s while speaking. Tests `tests/adventure-*.test.ts`, browser check `PORT=8803 node scripts/adventure-e2e.cjs` (run in background).
- Not done: feature flag/Admin switch, analytics events, in-duel guide hints, hint fading, regions 2-5, beginner playtest, real phone.

## Status (2026-12-18, abandon-context log DEPLOYED: web + edge `api` v73, no migration)
Next new migration = 093. Edge `api` v73 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s59` (commit 4e906d4); rollback refs, do not delete: `s58` (v72), `s57`, `s56`. Web rollback: `dpl_DmW82gFpG72MF4gsLYCJ4xEqmEs8`.
- `battle_abandoned` now carries `turns`, `lp`, `foe`, `ph` (main/battle), `mine` (1 = own turn) (allowlist in `src/server/analytics.ts`; event sent on `pagehide` in play.html). Purpose: find where new players quit (first data shows ~40% of started games abandoned, 26 of 73 sessions leave without any action). Owner plan: prototype "Story teaching mode" (4 characters, grunts then Lv15 boss; 42 Lv.15 characters exist, not 39) after data + 5 new-player test; nothing built yet.

## Status (2026-12-18, Synergy teams DEPLOYED: web + edge `api` v72 + migration 092)
Next new migration = 093. Edge `api` v72 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s58` (commit 6948749, adds Admin team-skill editor `PUT /api/synergy-skills`); rollback refs, do not delete: `s57` (v71), `s56`, `s55`. Web rollback: previous Vercel deployment `dpl_8iqjN3sFYkmny7agdBR7f1uMxdkk`.
- 7 adventure teams replace the 9 old game groups (team-lightning/moon/sun/wanderer/north/iron-guild/south-wind, 6 Lv.15 each; Lv.40+ inherit via chain). Buffs ATK/HP/DEF scale per 2..7 units (x1..x3.5); cap HP14/DEF6/ATK5 (`synergy_cap`). One skill per team (`affiliation_skills`: draw, damage_lp, heal_lp, cut, survive) run by `synTurnSkills`/`damageUnit`/`bd` in game.ts. Names editable in CMS (`taxonomy_values.name`). Old rows backed up in `synergy_092_*` (down migration restores).
- Sim (bot vs bot, 40 games/pair): all 7 teams 46-58%. Docs `docs/synergy/`. Admin skill editor + per-skill tests done (2026-12-18). Not done: real-phone check; owner may retune after real play.

## Status (2026-12-18, first-hour loop DEPLOYED: web + edge `api` v70, no migration)
Next new migration = 092. Edge `api` v70 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s56` (commit add6d93); rollback refs, do not delete: `s55` (v69)..`s53`. Web: merged `feat/first-hour-loop` + `feat/loop-complete`. Earlier today (web only, rollbacks): wide pages `dpl_6ieKBvZkH5MN3sg4vdHiAg8yiuXi`, bigger text `dpl_EozN3dJrhcUxnb3CCALrjAvevW6j`, deck/shop layout `dpl_DqsP3PGcYQ4UbsTT7NGG3gGzJH3B`, gentle start `dpl_GwHUF7eURuTunzmGxgcstnVFHPFZ` (543fffb).
- Context: testers (owner's fans) said the game is not interesting to play, only their own cards attract them. Goal: easy first hour, reason to farm Point, reason to climb. Gentle start (first 3 bot games show core tips only; each system tip once from game 4; `battle_abandoned` carries `turns`).
- First bot game: enemy LP 60. Game-over goal card (Point, shop, bot ladder). Deck editor tips (`deckTips`, advice only). Advanced systems (Evo/Fusion/Signature/element chips, Evo tab) hidden until 3 bot games, any PvP, or owning such a card (`advOpen`).
- Bot ladder page `botLadder()` = Story duels without scenes (same server duel, Point 10/20/35, daily cap 200 shared with Story).
- Server: `POST /api/play/first-win` (+50 Point once per profile, ledger `first_win`; client-claimed because bot games run in the browser). Monthly season (Asia/Bangkok month): `GET /api/play/season`, `POST /api/play/season/claim` (previous month, once per season, ledger `season`; tiers/rewards in `SEASON_TIERS`: 0/3/8/15/30 wins = 20/50/100/200/400 Point, proposals). Ranking page shows the season bar. Tests `tests/first-win-season.test.ts`.
- Not done: real phone, real players; owner may retune the Point numbers. NEXT (owner queued): Synergy rework (new groups by balance data, 2-7 unit scaling): analysis doc first, owner reviews groups, then sim, then migration.

## Status (2026-12-18, wide landscape lobby DEPLOYED, web only)
Web only (no migration, edge `api` v69 unchanged; next new migration = 092). Merged `feat/wide-lobby` (main ace1b27, Vercel READY `dpl_2aQaEyHXTfn3eAjdxbijKqhtGaS7`). Rollback: `dpl_Cy4UgjK2AExhha4Ni27A9SHSpAto` (37a8044).
- Landscape lobby (`lobbyConcept`, `.cv` 1672x941 canvas): `lobbyK()` now also sets `--lx` = extra half-width on screens wider than 16:9 (max 300px); left panels (`.c-id/.c-dk/.c-st`) shift left and right panels (`.c-nw/.c-ms/.c-cur/.c-top/.c-fb`) shift right by `--lx`; art is edge-faded (`.cv::before` mask) over a blurred full-screen copy (`#md.lbc::before`). Bottom room buttons 200px/20px font at left 412+216*i, hint 19px, bug-report + tutorial buttons moved to bottom right; Story/draw panels 238/252px high to clear the button row. Checked locally at 2400x1080, 1280x720, 844x390, 1024x768. Story panel only shows when the Story switch is ON (local test server has it OFF: add `storyon` body class).

## Status (2026-12-18, accessibility round DEPLOYED, web only)
Web only (no migration, edge `api` v69 unchanged; next new migration = 092). Merged `feat/a11y-touch-targets` (main b5088f3, Vercel READY `dpl_5GiaoqiquicxLvzvxWSkDMf8SQVC`). Previous good deployment for rollback: `dpl_5obeFsr17K1XLZu4u7rEjmyVtNLF` (5804cf3). Also deployed earlier today: portrait surrender icon in bot games (5804cf3).
- In-game top bar icons 36px, 6px gaps, 44px invisible hit areas (`.ibn::after`); bug-report button moved from the bar to Settings (`#sfb`); hand-card stats/level 10px; min text 12px; bot-level chips and `.pvsh` min-height 40px; `.inf` hit area +8px; 360px portrait LP row no longer clipped. Checked locally with Playwright (360x640, 390x844): no overlaps. Not tested: real phones, screen readers. Colour-blind markers were not needed (adv/dis labels exist).

## Status (2026-12-18, player-view UX round DEPLOYED, web only)
Web only (no migration, edge `api` v69 unchanged; next new migration = 092). Merged branches `feat/quick-confirm-toggle`, `fix/turn-label-round`, `feat/deck-backup-button`, `feat/lobby-primary-cta`, `feat/card-detail-tabs` (via `release/ux-2026-12-18`).
- In-game icon switch (shield, gold = ask / grey = don't ask) next to Settings controls the phase/end-turn confirm popup (`CFS().p`, localStorage `vcz_cf`); landscape has a menu row `#mcf` because the top bar is hidden there. Turn 2 opened by the opponent shows "ถึงตาคุณแล้ว (ศัตรูเล่นเทิร์น 1 ไปแล้ว)" in the hint (engine toast text untouched). Deck manager: "สำรองเด็คทั้งหมด" / "กู้เด็คจากโค้ดสำรอง" (one `VCZD1.` code per line). Portrait lobby: caption under Play Battle + pulse, smaller tiles. Card detail: tabs หลัก / ระบบ / เรื่องราว, Synergy list folds after 3 names ("ดูทั้งหมด").
- Checked locally with Playwright (360x640, 390x844, 844x390, 1280x720): no overlapping buttons. Not tested: real phones, PvP, Story, a full match. Rollback: Vercel dashboard.

## Status (2026-12-16, free-base copies + Evo/Fusion shop DEPLOYED)
Deployed 2026-12-16 (owner "Deploy"): migration 091 applied (next new migration = 092); edge `api` v69 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s55` (commit 0524482; NOTE: s53/s54 already existed, do not reuse); rollback refs, do not delete: `s54` (v68), `s53` (v67). Web main 26c11fa.
- Free base cards = Lv.15 characters, plain Spell/Trap (no `support`), Evolution, Fusion: 1 usable copy, copies 2-3 only from draw/shop (`isFreeBase`, `validateFreeCopies`, client `capOf`). `copyCap(type, free)` = 2 for free base.
- Plain SPL-001..010 / TRP-001..010 are in the draw pool (rare: SPL-007, TRP-001/008/009; uncommon 8; common 8; tiers by judgment). EVO-001/FUS-001 sold 100 Point, cap 2 (`FREE_EXTRA`), shop tab `evf`. 3 official shared decks rebuilt without duplicates (not re-simulated). Client flag `vcz_single_copy_v2` re-backs old over-limit decks.

## Status (2026-12-16, Story levels + single-copy economy DEPLOYED)
Deployed 2026-12-16 (owner "Deploy"), two rounds. Round 1 (main 2602ea3): migration 086 (`campaign_run`, level/run columns), edge v67 on `tmp-edge-bundle-s53`; Story easy/normal/hard, one draw per finished run (unlimited repeats). Round 2 (main b78d06d): migrations 087 + 088 applied (next new migration = 089), edge `api` v68 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s54` (commit c19dbb6); rollback refs, do not delete: `s53` (v67), `s52`.
- Single-copy rule: free Lv.15 character = 1 usable copy per player; copies 2-3 only from the draw (`copyCap('character')`=2, spells/traps 3). Server: `validateFreeCopies` (rooms `checkDecksFor` + seat check + shared-decks publish; scripted story decks exempt). Client: `capOf()` in play.html.
- Draw: 42 Lv.15 characters in the pool (087: 17 common / 15 uncommon / 10 rare by balance win rate). Duplicate beyond cap = no card, Point refund `DUP_REFUND` 10/20/40/80/150 (ledger kind `draw_refund`). Story claim prefers cards under the cap. Lv.40/70 NOT in the pool.
- Story Point 10/20/35 per win, daily cap 200 (`campaign-rules.ts`); draw price still 100.
- Decks live in each browser (localStorage): `deckMigrate()` backs old over-limit decks to `vcz_decks_backup_single_copy`, then adds "เด็คมือใหม่" (flag `vcz_single_copy_v1`). Bot decks untouched. 088 hid the 5 old `shared_decks` (status hidden, not deleted) and added 3 official single-copy decks.
- Balance sim (`scripts/balance-sim-single.ts`, 40 games/pair, repo seed data, not production): new decks vs random single-copy decks: หลุมพลาง(ใหม่) 38%, ละลายเกาะ(ใหม่) 75%, สมดุล(ใหม่) 65%; round-robin among new decks 43-63%. หลุมพลาง(ใหม่) looks weak: candidate for a tweak. Old 3-copy decks beat the new 1-copy decks most of the time (expected).
- Owner granted 50,000 Point to player "ตูน" (ledger kind `admin_grant`). Full suite 113 files / 1005 pass.
- Not verified: live API and phone UI of Story levels and the new draw. Fragment crafting ("หลอมเป็นเศษการ์ด") deferred by owner. Tournament flag still OFF.

## Status (2026-12-16, retention slice 1 DEPLOYED)
Deployed 2026-12-16 (owner "Deploy"): no migration (next new migration = 086); edge `api` v66 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s52` (commit 0118018); rollback refs, do not delete: `s51` (v65), `s50`. Web merged `feat/retention-slice1` (also contains owner's story-scene fix 544d496).
- Game-over screen: "ความคืบหน้า" card (Lv/EXP/today's missions from `/api/play/progress`) + ONE next-action button chosen by `src/engine/next-action.ts` (`VCZE.nextAction.pickNextAction`): claimable mission > login bonus > Story (flag on, items left, daily cap not reached) > next tutorial chapter > customise deck (>=3 games on starter) > replay. Never recommends PvP/quick match. Read-only: no reward/EXP/economy change; bot games still give no EXP/Point/mission (owner chose to keep it, option C 2026-12-16). Events `result_shown`, `next_action_shown` added to the analytics allowlist. Tests `tests/next-action.test.ts`, `scripts/retention-e2e.cjs` (local).
- Not done: beginner playtest (owner is sending the production link to testers), real phones, real 100-user load test.

## Status (2026-12-15, night 15, audit P3 fusion fixes DEPLOYED)
Deployed 2026-12-15: no migration (next new migration = 085). Edge `api` v64 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s50` (commit 00339d8); rollback refs, do not delete: `s49` (v63), `s48`, `s47`. Web: merged `fix/audit-p3-fusion` to main.
- E-02: Fusion pieces from the hand must be Lv.15. E-03: engine default `fusionStack.bottom` 50 -> 30 (production already used 30 via rule). HP/ATK untouched. Full suite 108 files / 980 pass.
- Local load sim `scripts/load-sim.ts` (100 players, 0 errors; PGlite only, real infra load test still needed before 30 Dec). Audit docs on branch `audit/full-game-2026-12-15` (not merged).

## Status (2026-12-15, night 14, security audit S-01 APPLIED)
Migration 084 (`084_rls_public_tables`) applied to production on 2026-12-15 (owner OK): RLS enabled and anon/authenticated grants revoked on `shared_decks`, `card_balance`, `gfx_config`, `avatars`, `site_images`. No web/edge change (edge `api` v63 unchanged). Next new migration = 085. Verified after apply: all 5 tables `relrowsecurity=true`, 0 API grants, security advisor no longer lists `rls_disabled_in_public`; `/api/play/features`, `/avatars`, `/decks/shared`, `/gfx-config` still 200. Audit docs + errata: `docs/system-audit/FULL_GAME_AUDIT.md`, `TEST_BASELINE.md`, `HANDOFF_ERRATA.md` (branch `audit/full-game-2026-12-15`, not merged to main). Full suite: 107 files / 963 tests pass.

## Design workflow (2026-12-16, DEPLOYED to main; docs + tokens only, game untouched)
4 tools, no lock-in: HTML/CSS prototype (default), Figma (Starter quota exhausted 2026-12-15), Penpot (no MCP connected yet), GitHub design system. Tokens: `design/tokens.json` -> `node scripts/build-tokens.mjs` -> `design/dist/*`. Prototypes in `design/prototypes/`, render with `scripts/design-shot.cjs`. Details: `design/README.md`. The live game (`play.html`) does not use the tokens yet; never overwrite `assets/`.

## Status (2026-12-15, night 13, TOURNAMENT system DEPLOYED, switch OFF)
Deployed 2026-12-15: migrations 082 + 083 applied; edge `api` v63 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s49` (commit 14eadec; rollback refs, do not delete: `s48` = v62, `s47` = v61); web merged to main. Feature flag `tournament` in `feature_flags` is **OFF**; preview with `/play?tournament=1`. Next new migration = 084.
- Tables: `tournaments` (kind official|friendly, season, host_player_id), `tournament_entries`, `tournament_matches`, `tournament_prizes` (pk tournament_id+player_id = paid once). Spec: `docs/superpowers/specs/2026-12-15-tournament-design.md`, plan `docs/superpowers/plans/2026-12-15-tournament.md`.
- Code: engine `src/engine/tournament-{pairing,rules,time}.ts` (pure; also in `public/engine.js` as `VCZE.tournament*`; `planTournament`/`estimateTime` feed the pre-create info box); server `src/server/tournament{,-admin,-flow,-settle,-prizes,-types}.ts`; `Rooms.settle` calls `settleTournament` next to the story branch (tournament games write no `pvp_matches`, give no PvP Point). Progress is lazy through `tick()` (no cron). Lock order: tournaments -> tournament_matches -> room. PGlite: never `db.query`/`eco.*` inside an open `db.transaction`.
- Player UI (`public/play.html`): entrance button + season hall (top 3 per Season) at the top of Ranking; Tournament hub (tabs home/friendly/events/hall/rules); friendly rooms (player creates, waiting lobby, host starts when full + all ready; no prizes, no trophy); admin events (prizes set in admin.html, season label field); full bracket table (all rounds, empty slots until drawn); plan + time estimate before creating a room (assumes ~8 min per game); live-match list for spectators.
- Tests: `tests/tournament-*.test.ts` (e2e: 6/8/10 players + friendly flow). Full suite ~12 min: run it in the background.
- Final review fixes (v63): a seat whose saved deck became illegal loses that game by walkover (startGame checks each seat incl. card rules; tick isolates each match); friendly rooms not started within 6 h are cancelled lazily. Deferred minor: the 100-open-room cap can overshoot under concurrent creates. Preview header `x-tournament-preview` is open to any client (same as story).
- Story scene (portrait): the top buttons sit on the image (`.stv-top.sc`).
- Not done / ideas: real per-game duration stats for the estimate; notifications outside the page.

## Status (2026-12-15, night 12, Figma art + page layout round DEPLOYED, Story switch ON)
Web only (no migration, edge `api` v61 unchanged; next new migration = 082). Merged `feat/figma-art-1215` (main = see git log).
- Story art: new `c2-aftermath`, `op-11`, `c2-victory` placed. Landscape side art per page (`SIDEC`): profile=Toon (full-body `full-toon.webp`, `FULLC`), hist=Ball, rank=Nu, col=Nu, deck=Add, shop=Add. Speech bubbles are rendered in `pgWrap` inside the side frame (rank: under the image, above the buttons). Rank page has quick match / join code / create room / public rooms buttons (`ACT`). Profile: no bottom sheet, grid layout. In-game landscape: turn banner `.bn` moved to top:112 so it no longer sits under `.hint`. Deck/collection related-card tiles (`.rc`) wrap text in a 3-col grid.
- Full-body side art for all 4 characters is in (`full-<toon|ball|nu|add>.webp`, `FULLC`). Figma nodes 16:2/16:3/16:4 hold the originals. Note: the connected Windows PC may be `TBZ-Graphics` (has curl, no git/ffmpeg); download there, stage with `device_stage_files`.

## Status (2026-12-15, night 11, landscape UI round DEPLOYED, Story switch is ON)
Web only (no migration, edge `api` v61 unchanged; next new migration = 082). Story switch was turned ON on 2026-12-14 (SQL on `feature_flags`; CLAUDE.md night-10 note "OFF" is outdated). Not merged on purpose: `fix/replay-owner-all` (owner declined).
- Landscape: identical top nav on every page frame (`PGD` n/t unified), one character per page in the left side art (`side-<toon|ball|nu|add>.webp`, `SIDEC`), profile bottom sheet, filter chips (2 rows) + search in Shop/Deck, Thai word-aware wrapping, element badge on card pictures, missions 2-column page, learn menus + recommended-decks page full-bleed (`#md.gdv`), tutorial ring only on the real button (`nxEl()`), deck builder action buttons on top, lobby deck panel no longer clipped.
- Open: Figma images (ch2 aftermath, c2-victory adult wolf) still not placed; device `DESKTOP-A2DPCUI` (เครื่องสตรีม) is reachable via Desktop Commander and can download from figma.com when a Figma file link is given.

## Status (2026-12-14, night 10, player-in-forest story + effect pop-ups + PK marker DEPLOYED, Story switch still OFF)
Deployed 2026-12-14: no migration (next new migration = 082); edge `api` v61 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s47` (commit afb62d2); rollback ref, do not delete: `s46` (v60).
- Story text (`db/story/follow-you.json`, IDs/images unchanged): Follow You flees into the forest after the poison; the PLAYER (speaker `ผู้เล่น`, no portrait) finds the cub (not Copter) and agrees to collect the 5 items and summon Copter back; op-04..06 + opening duel are framed as a flashback of Copter's summoning. Opening duel (`opening-godwa`, scripted/fixed deck) advances to the poison scene on WIN or LOSS (loss inserts `campaign_progress` wins=0, no Point/item; `CampaignResult.advance`, `CampaignMeta.scripted`).
- Game: spell/trap pop-ups say what the card does and who it affected (`popEv` `fxTxt/fxTg`, 5.2 s). Map: PK marker moved clear of the bottom buttons (`STM_ML/STM_MP`).
- Still open: 3 Figma images (ch2 aftermath, c2-victory adult wolf) generated but not downloaded.

## Status (2026-12-14, night 9, story replay menu + defeat screen DEPLOYED, Story switch still OFF)
Web only (no migration, edge v60 unchanged). Replay button "ดูเนื้อเรื่องตั้งแต่แรก" now opens a menu per section (ตอนเปิดเรื่อง, each character, ตอนที่ 2; only unlocked parts). "ดูทั้งหมดตั้งแต่แรก" (with start/end divider cards) is owner-only: shown when the browser opened `/play?storyall=1` once (localStorage `vcz_story_all`; a spoiler gate, NOT server-enforced). Story duel defeat screen shows the pre-duel confrontation art (`stDuelArt`, existing art, dark filter) with buttons เริ่มใหม่ / จัดเด็ค / ไปที่ Lobby. Dedicated defeat art not made yet; 3 Figma images (aftermath, op-11, c2-victory) still not downloaded.

## Status (2026-12-14, night 8, story dialogue revision DEPLOYED, Story switch still OFF)
Deployed 2026-12-14: no migration (next new migration = 082); edge `api` v60 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s46` (commit fe22681); rollback ref, do not delete: `s45` (v59). Chapters 1-2 dialogue + portraits in `db/story/follow-you.json` revised per the owner's handoff (Copter stays in the other dimension until the ritual; ritual restores Follow You and returns Copter; GOD WA motive). IDs/routes/duels untouched. Per-character dialogue files: `docs/story/dialogue/`.
- Image mismatches still open (3 new images generated in Figma AI, 3 credits, total 58, NOT yet downloaded: figma.com blocked in sandbox and PC offline): ch2 post-duel scene reuses `op-08` (poison scene); `op-11` shows POV hands holding the cub; `c2-victory` shows the cub instead of the adult wolf. Replace when the files can be downloaded.

## Status (2026-12-14, night 7, story portrait layout DEPLOYED, Story switch still OFF)
Web only (no migration, edge v59 unchanged). Portrait phones: scene image (16:9) + dialogue box are stacked and centered (`@media(max-aspect-ratio:1/1)` rules near `.stv-bg` in play.html); speaker portrait sits left of the text box.

## Status (2026-12-14, night 6, story scene fit DEPLOYED, Story switch still OFF)
Web only (no migration, edge v59 unchanged). Story scene art now `object-fit:contain` over a blurred copy (`.stv-bgb`) so heads are no longer cropped; dialogue portrait smaller and raised above the text box (portrait viewport: scene at top, portrait ~24vw).

## Status (2026-12-14, night 5, chapter 2 dialogue DEPLOYED, Story switch still OFF)
Deployed 2026-12-14: no migration (next new migration = 082); edge `api` v59 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s45` (commit 24d19b7); rollback ref, do not delete: `s44` (v58). Chapter 2 scenes now have full draft dialogue (my text, owner will edit; `db/story/follow-you.json`, export `docs/story/DIALOGUE.md`).

## Status (2026-12-14, night 4, landscape group art + icons + story draw boost DEPLOYED, Story switch still OFF)
Deployed 2026-12-14: main = see git log. No migration (next new migration = 082); edge `api` v58 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s44` (commit b15cd88); rollback ref, do not delete: `s43` (v57).
- Story reward draw (`claimRareDraw`): 90% rare, 10% higher tier (7.5% epic, 2.5% legendary; `storyDrawTier`, owner 2026-12-14); falls back to rare/lower tier if a tier is maxed. Normal draw rates unchanged (58/24/12/4.5/1.5, pity 30).
- Landscape page frames (shop/collection/deck/history/ranking/profile/draw): the single-NPC art is covered by `.pgside` group art (`assets/lobby/char/group-side.webp`), NPC nameplates removed from `PGT`. New icons `assets/story/follow-you/ui-nav-rewards.png` (hub rewards menu) and `assets/lobby/ui/icon-draw.png` (`NVI.draw`). Dialogue export for editing: `docs/story/DIALOGUE.md`. Figma AI credits used for new art: 55 total.

## Status (2026-12-14, night 3, rare draw + shop categories DEPLOYED, Story switch still OFF)
Deployed 2026-12-14: main = 77e554c. Migration 081 (`campaign_rewards`) applied (next new migration = 082); edge `api` v57 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s43` (commit 58e5ef5); rollback ref, do not delete: `s42` (v56).
- Story: after the final duel (`final-godwa`) the player gets ONE rare-tier card draw (`GET/POST /api/play/story/:id/rare-draw`, kind `rare_draw`, ledger `story_rare_draw`; 409 when claimed or all rare cards maxed). Summoning-altar BG `assets/draw/draw-bg-wide|tall.webp` is shared by the Story reward page and the game draw page. Replay button "ดูเนื้อเรื่องตั้งแต่แรก" on story select + hub (scenes only, no duels, no progress change).
- Shop v2 (web only): category tabs (การ์ด / สุ่ม·แพ็ก / เร็วๆ นี้), `PACKS` array in play.html for future packs (server has only the Spell/Trap draw, 100 Point), clean card tiles (`shTile`), gold-frame buttons on non-lobby pages, group-art banner `assets/lobby/char/group-banner.webp` on pages without one. Landscape pages still use the per-page NPC art (owner wants the group art there: needs new BG).

## Status (2026-12-14, night 2, Story chapter 2 cloak scenes DEPLOYED, Story switch still OFF)
Web only (no migration, edge v56 unchanged). Chapter 2 `c2-ritual` script (`db/story/follow-you.json`): ritual -> `c2-summon` (Copter returns in black cloak) -> `c2-faceoff` -> `c2-duel` -> duel `final-godwa` -> op-08 -> `c2-victory` -> end. New art `c2-*.webp` + `portrait-copter-cloak.webp`. Dialogue is MY draft, owner may supply real lines (edit JSON only). Four scene images were recompressed under the 250 KB limit of `tests/story-art.test.ts` (it had been failing on main after the new-art deploy).

## Status (2026-12-14, night, Story new art DEPLOYED, Story switch still OFF)
Web only (no migration, edge v56 unchanged). Owner asked for the SAME story with NEW images: all 10 portraits (`portrait-*.webp`, 768x768 squares, framed by CSS `#stv .stv-por`), chapter-1 opening scenes `op-*` and the duel/reveal/ritual/hub-06 scenes (`pk|guideten|lalaping|bobo|asuna*|ritual-*|hub-06`) were regenerated with Figma AI (1280x720 webp, same file names, no baked text). Old art is in git history (before merge of `feat/story-new-art`). Not replaced: `card-*-015.webp`, op-07 (unused). Portraits are opaque squares (true transparency would need regeneration on flat colour + keying).

## Status (2026-12-14, evening, Story art DEPLOYED, Story switch still OFF)
Web only (no migration, edge v56 unchanged). Figma-AI generated Story art in `assets/story/follow-you/`: `cover-wide|tall|square.webp` (cover used on the Events Story slide + Story home hero), clean world map `map-wide|tall.webp` (hub markers placed per orientation by `STM_ML`/`STM_MP` in play.html), item icons `item-<id>.png` (rewards grid, locked = gray), `ui-nav-*.png` (hub side menu) + `ui-marker-frame*.png` (gold ring on hub markers, `.stm-mk::after`) (wired 2026-12-14), `hub-04-wide|tall.webp` (baked border/markers, unused). Cover characters came from text prompts only (not faithful to the story art); Ball's real cover (Asset Request #5) may replace it. Old scene/portrait art is kept (owner OK). Chapter 2 story + new art wait for the owner's plot.

## Status (2026-12-14, Story hub UI + new lobby art, DEPLOYED, Story switch still OFF)
Deployed 2026-12-14: main = 5b2def9 (feat/story-hub-modern-rpg-impl). Migration 080 (`campaign_duel_log`) applied (next new migration = 081); edge `api` v56 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s42` (commit 18763dd); rollback ref, do not delete: `s41` (v55).
- New lobby look: group art `assets/lobby/char/`, logo/icons/button frames/Play medallion in `assets/lobby/ui/` (cut from Toon's UI sheets), Story slide first in lobby Events (gated by `data-story`), portrait lobby uses the same Play medallion. Owner rejected: panel frames cut from the frame sheet (stretched/not cut cleanly) - removed; wants true-transparent frames from Ball if any. Branch `fix/play-battle-text`: Play Battle text image (`text-play-battle.png`), preview first, wait for Deploy. Story cover is still a placeholder (Asset Request #5).

## Status (2026-12-11, Story enemy decks + Admin Story Deck, DEPLOYED, Story switch still OFF)
Deployed 2026-12-11: migrations 078 (`story_enemy_decks`) + 079 (deck library) applied (next new migration = 080); edge `api` v55 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s41` (commit 6d18f23); rollback ref, do not delete: `s40` (v54).
- Story enemy decks now live in DB table `story_enemy_decks` (key = duel id; a row overrides that duel's deck/evo/level/bonusLp/bonusDraw in `Campaign.startDuel` via `src/server/story-decks.ts`; no row = deck in `db/story/follow-you.json`). Admin page "📖 Story Deck ศัตรู" (`GET /api/admin/story-decks`, `PUT/DELETE /api/admin/story-decks/:key`, permission `write`): edit deck, Evo (only the owner's own forms), level easy/normal/hard, bonus LP / extra opening cards. Editing applies at once, no deploy.
- Library: every Lv.15 character x easy/normal/hard (126 rows, keys `<chain>-easy|normal|hard`), generated by `scripts/build-story-deck-library.py` from `scripts/story-deck-library-data.json`; rules in `docs/story/DECK-BUILDING-RULES.md` (owner asked to record them). Hand-built decks: GOD WA, PK, GUIDETEN, LALAPING, BOBO, ASUNA (`docs/story/enemy-decks.md`). Library decks are NOT simulated (rule-generated); only the 7 story decks were.
- GOD WA has 2 story fights: `opening-godwa` (easy) and `final-godwa` (very hard: hard + bonusLp 100 + bonusDraw 2; chapter-2 end, dialogue is placeholder).
- Not done: wire new characters' duels into the story (needs script + chapter work); browser e2e `scripts/story-decks-e2e.cjs` hung locally (not verified in a browser; API tests pass).

## Status (2026-12-11, Story switch DEPLOYED, switch is OFF)
Admin "📖 Story Mode เปิด/ปิด" (super_admin) -> `GET/PUT /api/admin/story`, table `feature_flags` (migration 077, key `story`, default OFF; next new migration = 078). Public `GET /api/play/features` -> `{story}`; play.html shows `[data-story]` buttons only when ON. While OFF, `/api/play/story*` returns 404 unless header `x-story-preview: 1` (sent by play.html after `/play?story=1` was opened once; owner preview). Deployed: migration 077 applied, edge `api` v54 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s40` (commit 5a28bca); rollback ref, do not delete: `s39` (v53). Switch stays OFF until the owner flips it in Admin.

## Status (2026-12-11, Story Mode DEPLOYED, hidden behind ?story=1)
Deployed 2026-12-11: migration 076 applied (next new migration = 077), edge `api` v53 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s39` (commit 541bcd0); rollback ref, do not delete: `s38` (v52). Story buttons are hidden in the UI unless the page was opened once with `/play?story=1` (remembered in localStorage `vcz_story_on`; CSS `body:not(.storyon) [data-story]`); remove that rule + the `storyon` line in play.html to open it to everyone. API routes are not gated. Branch `feature/story-mode` (from main e1b2fde; spec `docs/superpowers/specs/2026-12-10-story-mode-design.md`, plan `docs/superpowers/plans/2026-12-10-story-mode.md`). Main (deployed): e1b2fde = synergy display names; edge `api` v52 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s38`; rollback ref, do not delete: `s37` (v51). Rule `fusion_any_pair` is disabled in production.
- Story Mode "Follow You" (code name `campaign`, because "story" already means card Story links): lobby button -> story select -> visual-novel scenes (`db/story/follow-you.json`, art `assets/story/follow-you/`) -> duels with the player's OWN deck against a server bot (a `play_rooms` row with `meta.campaign`, seat 1 has no token; `src/server/campaign*.ts`). Win = 10 Point (rematch allowed, 100 Point/day cap, ledger kind `story`); opening duel (fixed deck) pays nothing; loss = retry. 5 items from 5 duels unlock chapter 2 (stub ending). Client flow in `src/engine/story-flow.ts` (`VCZE.storyFlow`), screens in `public/play.html` (`storyHome/storyOpen/storyDuel/storyEnd`). Enemy decks are placeholders: table in `docs/story/enemy-decks.md` (`scripts/story-enemy-sim.ts`). Browser check: `PORT=8801 node scripts/story-e2e.cjs`.
- Owner still to supply: real dialogue, chapter-2 story, regenerated BOBO hat image, approval of enemy decks. Known limit: dialogue is placeholder.

## Status (2026-12-10, evening, deployed)
Deployed: main = see git log (merge of admin-shared-decks, cms-gfx-config, emotes-redesign, cms-card-type-registry, counter-traps, lv15-heal-when-attacked). Migrations 073 (`gfx_config`), 074 (counter-traps TRP-057..060), 075 applied (next new migration = 076; 051 branch `fix/lv15-no-heal` is SUPERSEDED by 075, do not merge). Edge `api` v51 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s37` (commit c20a334); rollback ref, do not delete: `s36` (v50).
- Admin: "⭐ เด็คแนะนำ" page, "🎨 กราฟิก" page (DB-backed colour overrides, `GET /api/play/gfx-config` public, `PUT /api/admin/gfx-config`; play.html loads API first, falls back to `/gfx/gfx-config.json`), card editor "ความเข้ากันได้กับเกมจริง" panel (`src/engine/card-type-registry.ts`) + beta-lab test link.
- Game: emotes redesigned (tile picker + pill bubbles); 4 new counter-traps (new op `wipe_trap`, bonus applied by `counterBonus` after cancel; placeholder art = TRP-036's); LALAPING-015/SMILE-015 turn-end heal 10 now only if THAT unit was attacked in the opponent's turn (`cond ally_attacked`, `Unit.hitTurn`).
- Still open: Synergy scaling by count (needs sim), bot-synergy merge, not yet: block publishing of engine-unsupported card types, preview of Draft cards.

## Status (2026-12-10, official decks, deployed)
Deployed: main = 0c72c7a (feat/official-decks). Migration 072 applied (next new migration = 073; 051 still only on `fix/lv15-no-heal`). Edge unchanged (`api` v50, `tmp-edge-bundle-s36`; rollback ref `s35`).
- "Deck แนะนำ" now has 2 OFFICIAL decks (author VAreCrazy, free cards only, 40 cards): "ละลายเกาะ" and "หลุมพลาง" (owner-named). Sim vs the two player decks (Asuna "ยื้อสุดชีวิต"/"ดาเมจล้วน"): first deck 55%/43%, second 57%/20%. Owner declined further tuning. Tests that read `shared_decks` must `DELETE FROM shared_decks` after `migrateUp` (072 seeds rows).

## Status (2026-12-10, dark board + swap revert, deployed)
Deployed: main = ced81ae (fix/swap-any-level). Migration 071 applied (next new migration = 072; 051 still only on `fix/lv15-no-heal`). Edge `api` v50 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s36` (commit d834892); rollback ref, do not delete: `s35` (v49).
- Owner revert: dark board SPL-043/TRP-032 back to +10 ATK / +5 DEF (loser light -10/-5); swap spell SPL-007 may take an enemy of ANY level again (engine check + UI filter + condition text removed). The DEF nerf of 070 stays.

## Status (2026-12-10, meta nerf, deployed)
Deployed: main = see git log (feat/nerf-meta). Migration 070 applied (next new migration = 071; 051 still only on `fix/lv15-no-heal`). Edge `api` v49 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s35` (commit 6973c26); rollback ref, do not delete: `s34` (v48).
- Nerf with HP/ATK untouched (owner): DEF POINT 8, GOD-WA 9, LALAPING 15, DNMAN 1, PIKACHU 1; dark board (SPL-043/TRP-032) +5/+3; swap spell SPL-007 cannot take an enemy of higher level than the given unit. Official Synergy sample deck for "Deck แนะนำ" NOT added (owner: not yet). Sim tool: branch `tools/meta-sim` (`scripts/meta-sim.ts`, 10 meta decks in `docs/balance/meta-decks-2026-12-10.json`).

## Status (2026-12-10, Fusion balance, deployed)
Deployed: main = see git log (feat/signature-buff). Migration 069 applied (next new migration = 070; 051 still only on `fix/lv15-no-heal`). Edge `api` v48 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s34` (commit d47e4be); rollback ref, do not delete: `s33` (v47).
- Owner rule: stats ordered by summon difficulty Lv15 < Signature < Fusion < Evo Lv40 < Lv70 < Lv99. Fusion now: second card 30% (`fusion_stack_stats.bottom_card_percent`, previously ignored by games, now wired into `GameConfig.fusionStack`), any-pair bonus HP+10/ATK+5. Bot now casts raise-to Signature spells.

## Status (2026-12-10, late, deployed)
Deployed: main = fb3f090 (rename cards + Game Synergy, migration 068 applied; next new migration = 069). Web + migrations 066 and 067 (applied); edge `api` stays v47 (stub -> `edge-bundle.js` on `tmp-edge-bundle-s33`, commit 041149a; rollback ref v46 = `s32`). Next new migration = 069 (051 still only on `fix/lv15-no-heal`).
- Draw cards: art-only crops (spell art mapping is a thematic guess, owner may swap in CMS); 5 power tiers common/uncommon/rare/epic/legendary (`cards.draw_tier`, rates in `game_rules.draw_rates` 58/24/12/4.5/1.5, epic+ pity at 30); filters on Shop/Draw/Deck builder.
- Card text wording pass (migration 067, display text only: `cards.rules_text` + `card_effects.description`; engine-parsed `action_text/target_text/...` untouched): ฝ่ายตรงข้าม / ส่งลงสุสาน / ฟื้นฟู HP / อัญเชิญ...ลงสนาม, "ใบ"->"ตัว" for field units. SPL-007/008 descriptions follow the rules (owner), SPL-001 keeps "(คิดตัวคูณธาตุ)", FUS-001 untouched. Audit data: `docs/card-text/changes-2026-12-10.json`. Not changed: UI strings in play.html, effect-registry/support-registry wording (parse keys), flavor texts.
- UI: landscape nav has อันดับ again (Draw no longer in the top bar); Shop lists "⭐ หมวดเด่น: สุ่มการ์ด" first; "ซ่อนตัวกรอง" button (`fltHide`) on Shop, Draw, Deck builder and landscape Collection.
- Full vitest run was not completed this session (runs hung/killed); targeted tests (card-text-wording, xss lint, vercel routes, login-bonus-pity) pass.

## Status (2026-12-10, deployed)
Web only (no migration, edge v46). Also: while choosing a target (attack/spell/evolve) the card info (i) and element buttons ignore taps (`body.ingame .c.tg .inf,.el{pointer-events:none}`) so phone taps pick the card. Draw page (สุ่มการ์ด): top "‹ กลับ" button (to lobby), result page has "กลับหน้าหลัก", and it uses the shared page frame (`PGK/PGD/PGT` kind `draw`, reuses `pg-shop.jpg`; portrait `PVK/PVH` draw). Gap-closing graphic round is DEPLOYED (main a5440c2). Owner REJECTED (not merged; branches left on GitHub): UI reference skin `feat/ui-ref-skin`, new lobby backgrounds `feat/lobby-bg-v2` and `feat/lobby-bg-v3` - keep the original lobby art.

## Status (2026-12-09, graphic engine; steps 1-5 + whole-game pass + gap round DEPLOYED)
Gap round (branch only): all 12 game elements incl. physical + neutral, type frames Spell/Trap/Evolution/Fusion (`data-vgt`), card entrance + detail flip, Victory/Defeat banner (`gfxEnd`), per-element board ambience (`#vgamb[data-env]`), tabs/loading/hover polish. Full tests 700 pass. Real-phone perf test + landscape lobby visual check still open.
Branch `feat/graphic-engine-ingame` (on top of `feat/graphic-engine-demo`): CSS Graphic Engine (`public/gfx/gfx.css|js`, docs `docs/graphic-engine/TECHNICAL_DESIGN.md`, demo page `/graphic-demo`). Integration step 1+2 only: in-game Settings button "กราฟิกใหม่" (localStorage `vcz_gfx`, default ON (since step 4; user can turn off, `vcz_gfx`=0), lazy-loads /gfx/*) swaps the battle effects (`gfxRun` in `fxRun`) for VGFX overlays. Presentation only; engine/DB/API untouched. vercel.json has 2 extra rewrites (`/graphic-demo`, `/gfx/*`). Step 3 done (`public/gfx/gfx-game.css`, `vgA()` adds data-vglv/vgr/vgel to field+hand cards). Step 4 done in-game only (ambient layer `#vgamb` fog+particles tinted by board element, obsidian/gold panels, 3D buttons; lobby/shop/collection NOT restyled). Step 5 done: `public/gfx/gfx-config.json` (colour overrides, validated by `VGFX.applyConfig`; edit = web deploy). Whole-game pass (owner 2026-12-09): `vgScan()` tags card tiles on lobby/collection/shop/deck pages (data-vgs + data-vglv/vgr/vgel), `#vgamb` is a full-screen ember layer outside battle, gold panel frames everywhere. Landscape lobby pages not visually verified. Not built: CMS/DB editor for config. Not yet: real-phone perf test.

## Status (2026-12-09, night 3, deployed)
Web only (no migration, edge v46). Play button medallion is the ORIGINAL art again (the `.c-pov` text plate was removed by owner request); fullscreen/music/sound corner buttons are stacked vertically in the right margin in landscape lobby/pages (media query near `#md.pvf~#fsb`).

## Status (2026-12-09, late evening, deployed)
Deployed: main = see git log (branch `feat/lobby-real-text`). Web only: no migration (next = 066), edge stays v46 (`tmp-edge-bundle-s32`).
- Owner wants REAL TEXT everywhere (no text baked into art showing through): landscape lobby + page frames (`pgWrap`) now overlay opaque plates with real text: nav bar + tabs (`nvBar`/`nvPlate`, `NVL`), page titles, NPC nameplates, speech bubbles, collection caption (`PGT` coords in canvas px, `pgText()`). Tab 'Rank' -> 'สุ่มการ์ด' (draw); ranking still under เพิ่มเติม. The Play button medallion text is covered by `.c-pov`. Logo stays as art. If the art files are replaced by text-free versions the plates can be removed.

## Status (2026-12-09, evening, deployed)
Deployed: main = see git log (branch `fix/draw-pool-shop-cards`). Edge `api` v46 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s32` (commit 4fe36ce); rollback refs, do not delete: `s31` (v45)..`s3`. Migrations through 065 applied (next new migration = 066; 051 still only on `fix/lv15-no-heal`).
- Board cards (20) + rare cards (5) are sold in the shop again (700 / 1000 Point, migration 065) AND stay in the random draw (6% / 2%, rates NOT shown to players); pity: 30 draws without a board card -> next is a random board card. Landscape lobby: Rank tab -> "สุ่มการ์ด" (ranking still under เพิ่มเติม), Ranked panel -> featured cards (1 rare + 2 board, rotating daily). The lobby background art still says "Ranking" on that tab (CSS label covers it); owner finds the art too AI-looking, wants alternatives.

## Status (2026-12-09, night 2, deployed)
Deployed: main = see git log (branch `feat/ux-audit-complete`). Edge `api` v45 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s31` (commit bf0f7f9); rollback refs, do not delete: `s30` (v44), `s29` (v43)..`s3`. No new migration (next = 065; 051 still only on `fix/lv15-no-heal`).
- New: 4 engine events (`ability`, `hand_full`, `trap_negated`, `board_cleared`) so every visible effect has a log line; gray hand cards show "ใช้ไม่ได้: <reason>" in the card popup (`handWhy`, mirrors `handDim`); ledger names for draw/login; `#md` is role=dialog; board cells get aria-labels from game state. Contrast scan (WCAG AA) on lobby/shop/draw/missions/ledger found no failures. Verified portrait + landscape bot game locally.
- Still not done: usability test with real new players, screen-reader test on a real device.

## Status (2026-12-09, night, deployed)
Deployed: main = see git log (branch `feat/ux-zero-confusion`). Edge `api` v44 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s30` (commit bf11fef); rollback refs, do not delete: `s29` (v43), `s28` (v42)..`s3`. Migrations through 064 applied (next new migration = 065; 051 still only on `fix/lv15-no-heal`).
- New: Zero-Confusion UX round (ChatGPT audit `docs/ux-ui/UX_ZERO_CONFUSION_AUDIT_2026-12-09.md`): draw confirm dialog, deck checklist button + sticky header, room step bar, base-vs-field stats in card popup, loading/error/retry pattern, target counts in the hint, keyboard access + pinch zoom + global reduced-motion + 12px min small text, Thai term unification (คู่ต่อสู้/สังเวย/Fusion/กับดัก/Point), CMS status stepper (Draft -> Review -> Approved -> Published).
- **7-day login bonus** (migration 063 `players.login_streak/login_day`, rewards 20/20/30/30/40/40/100 Point, `/api/play/login-bonus[/claim]`, in the Missions page). **Random draw tiers** (migration 064 `cards.draw_tier`): board cards (20) + rare cards (5) are DRAW-ONLY (no shop price); rates board 6% / rare 2% / common 92% (`DRAW_RATES` in economy.ts), pity: 30 draws without board/rare -> next is guaranteed board/rare (`draw_pity`). Down migration restores 700/1000 shop prices.
- Not done: usability test with real new players; deeper contrast audit; single-sentence ability event (existing events already carry the source).

## Status (2026-12-09, late, deployed)
Deployed: main = d12fa8f. Edge `api` v43 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s29` (commit dbced31); rollback refs, do not delete: `s28` (v42)..`s3`. Migrations through 062 applied (next new migration = 063; 051 still only on `fix/lv15-no-heal`).
- New: bot difficulty chips (lobby, both orientations), attack/trap events carry `cid` (correct art in pop-ups), portrait/landscape parity (no scrolling to reach buttons; icon buttons; collapsible Collection filter), card-art image retry. Not merged: `feat/ui-collection-shop` (owner rejected that look). Pending owner approval: 7-day login, pity draw, emotes.

## Status (2026-12-09, deployed)
Deployed: main = see git log. Edge `api` v42 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s28` (commit f3f4105); rollback refs, do not delete: `s27` (v41), `s26` (v40)..`s3`. Migrations through 062 applied (next new migration = 063; 051 still only on `fix/lv15-no-heal`).
- New: Collection sorts by card name then element + element filter chips; tutorial skip button fixed top-right; "วิวัฒนาการไม่ได้: <reason>" button on field units; **Lv40/70/99 forms always return to the Evolution deck** (death, sacrifice, replaced on evolve, bounced by TRP-009; `isForm` in game.ts; used Evolution card still goes to the graveyard); **evolution sacrifices may be any level** (owner 2026-12-09, migration 061 `evolution_sacrifice_same_level` = false, engine default false; Admin can flip it back; bot sacrifices the weakest first).
- Also deployed 2026-12-09: gray unusable cards are not tappable (info button stays; own field units stay tappable in main phase); `drive()` bot loop is exception-safe + 2.5 s watchdog; **Beta link v2** `/play?beta=TOKEN` = the real game (lobby, shop, PvP rooms) with every published card x3 unlocked: `players.beta` (migration 062) set by `POST /api/play/beta/join` (valid token + switch ON), `Economy.inventory` returns all cards for beta players while the switch is ON; the beta link keeps its own profile key `vcz_pk_beta` and deck store `vcz_decks_beta`; old card lab at `/play?beta=TOKEN&lab=1`.
- Tutorial now 12 chapters + deck guide (2026-12-09): ch9 Evo Lv70/99, ch10 Signature, ch11 element board, ch12 element advantage, 'จัดเด็ค' info pages (`deckGuide()` in play.html); simLab moved to menu index 13. Web only, no migration/edge change.
- Owner answers 2026-12-09: NO Fusion nerf; unusable gray cards not tappable (done); tutorial 'bot freezes after tapping other buttons' not reproduced, hardened only.

## Status (2026-12-08, evening)
Deployed: main = see git log. Edge `api` v40 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s26` (commit 640048d); rollback refs, do not delete: `s25` (v39)..`s3`. Migrations through 060 applied (next new migration = 061; 051 still only on `fix/lv15-no-heal`).
- New since noon: Discord webhook for in-game bug reports (stored in DB table `integrations`, migration 058), per-player confirm toggles (Settings: attack / evolve-fuse-spell / phase change), gray units that cannot attack, net damage numbers in the attack popup, hand cards that cannot be used are gray, in-game Settings button (portrait top bar), DEF tweaks 059/060 (SATOSHI-015 11, BADGUY-015 12, BACKJI-015 16; HP/ATK untouched by owner order), client seed `db/seed/*.json` + `public/engine.js` now mirror production (Lv15 DEF, Signature v2).
- Balance: all 42 Lv15 characters 38-59% win rate (150 games each, `scripts/balance-sim.ts`). Archetype test `scripts/archetype-sim.ts` (branch `feat/synergy-story-balance`): Fusion 78% overall (too strong), Story 50%, Synergy 42%, Evo 42%, plain 39%. Owner wants Synergy/Story to be competitive ("สูสีพอสู้ได้"); proposal pending his answer: nerf Fusion bonus (HP +10 / ATK +5) first, then re-measure.
- Known: Discord delivery of bug reports not yet confirmed end to end; owner reports a unit that cannot attack sometimes not gray in a bot game + cards vanishing after pressing attack (not reproduced locally).

## Status (2026-12-08, noon)
Deployed: main = a33d246. Edge `api` v39 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s25` (commit caa95f6); rollback refs, do not delete: `s24` (v38)..`s3`. Migrations through 057 applied (next new migration = 058; 051 still only on `fix/lv15-no-heal`).
- New: element matrix v3 (055), Signature v2 (056, raise-to baselines), CMS "⚖️ บาลานซ์" page (057 `card_balance`, tiers + stat tuning + bot-sim per card type, `src/server/balance.ts`, `scripts/balance-sim.ts`), card detail v3 (related cards + back), lifted-card confirm for evolve/fuse/sacrifice/spell, attack = dashed line + head-to-head comparison popup (buffs, element, predicted result) + result popup after the fight.
- Known: client seed `db/seed/*.json` is stale vs DB (031 DEF rebalance, matrix v3, Signature v2): bot games/tutorial/card detail use seed, online rooms use DB. `scripts/playtest-e2e.cjs` fails at the intro gate. Not verified: balance-page simulate on the edge (CPU limit; batches of 4 games), mobile layout of the new popups.

## Status (2026-12-08, deployed 09:20)
Deployed: main = c4b502e. Edge `api` v38 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s24` (commit 26118d6); rollback refs, do not delete: `s23` (v37)..`s3`. Migrations through 054 applied (next new migration = 055; 051 still only on `fix/lv15-no-heal`).
- New: **Deck แนะนำ** (shared decks: `shared_decks`, `/api/play/decks/shared`, "📣 แปะ" per deck + "⭐ Deck แนะนำ" page, max 3 per player, admin moderation API `/api/admin/shared-decks`, no Admin UI yet), Beta lab builds a full 40-card deck (3 copies each) vs the bot, the 4 known failing tests fixed (all tests pass).

## Status (2026-12-08, late)
Deployed: main = see git log (branch `feat/special-summon-elements` merged). Edge `api` v37 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s23` (commit 697f61c); rollback refs, do not delete: `s22` (v36), `s21` (v35)..`s3`. Migrations through 053 applied (next new migration = 054; 051 still only on `fix/lv15-no-heal`).
- Element matrix v2 (053), special summon (Evo/Fusion share 1 per turn; normal Lv.15 summon separate), tutorial 8 chapters (passive enemy, rigged scenarios), full hand (10) draws go to graveyard, drawing the LAST deck card loses immediately, phase guide hint line, trap pop-up shows attacker + trap card, deck builder tiles show HP, fix: card detail from shop closed instantly.
- Known: 4 tests fail on main (xss-allowlist-lint x3, game-config fusionAny default).

## Status (2026-12-08)
Deployed: main = a3addbe. Edge `api` v36 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s22` (commit 1012d9c); rollback refs, do not delete: `s21` (v35)..`s3`. Migrations through 052 applied (next new migration = 053; 051 is still only on `fix/lv15-no-heal`, NOT applied).
- Built (all deployed): game-feel (damage preview, Lv.70/99 entrance, game-over replay, card-flip reveal, element challenges local only), **random draw** (migration 052: `cards.in_draw`, rule `draw_price` = 100 Point, 40 generic Spell/Trap cards SPL-052..071 + TRP-037..056 with `support.link ''`, `GET/POST /api/play/draw` x1/x10, shop tab "สุ่มการ์ด", max 3 copies, not sold in shop, placeholder art replaceable in CMS; generator `scripts/gen-draw-cards.py`), **card detail v2** (sectioned detail, HP/ATK/DEF icons, element badge + element popup/table, i buttons, tap-outside close), **phase change always asks for confirmation** (tutorial excepted), **tap own unit in battle phase = straight to target selection**.
- Generic support cards: validator allows empty `link` when every unit-picking op names who (spell ally/enemy; trap attacker/victim/ally/other_ally or `link` for self_attacked/own_attack/self_destroyed/kill_by_attack/enemy_target).
- Known: 4 tests fail on main (xss-allowlist-lint x3, game-config element_matrix).

## Status (2026-12-04)
Deployed: main = 0f679c5 (PR #52). Edge `api` v35 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s21` (commit b76b212); rollback refs, do not delete: `s20` (v34)..`s3`. Migrations through 050 applied.
- Built since 12-01 (all deployed): Lobby v2 + page frames, Point/Coin currency names, Beta test link `/play?beta=TOKEN` (card lab vs bot, Admin on/off switch), lobby share-game button + in-layout tutorial, Fusion any pair (rule `fusion_any_pair` + stat-fitted bonuses, migration 050), board-element pop-ups (trap fired / evolution cancelled / attack cancelled) and no flicker/watermark, **element board art**: 10 elements x landscape+portrait in `assets/board/<element>-land|port.jpg`, slot tint = element colour (`--bel` in play.html; missing file falls back to tint). Art kit/prompts: `docs/board-art/` (branch `docs/board-art-kit`, not on main).
- Already in game (older notes said "not built"): level/EXP (from PvP matches), daily missions (+claim), ranking (`/api/play/ranking`), events/announcements (Admin + in game; none posted yet), counter-trap, bug reports. 141 cards published, all have art. All 60 character abilities parse (none left as text only). PvP: 5 matches recorded in production.
- Owner decisions 2026-12-04: Gems / Battle Pass only after the Universe import; cost histogram in the deck builder NOT planned (no mana cost in this game); Deck 1/2/3 tabs skipped for now (multi-deck manager already exists); Lv.99 shop price and Universe connection wait for the owner.
- LALAPING-015 / SMILE-015 turn-end heal: tested on all 42 Lv15 cards, heal never exceeds max HP (a visible +10 comes from Story HP+10 partners or Lv70 aura). Branch `fix/lv15-no-heal` (migration 051 removes the two heals) is NOT merged/applied; only on the owner's say.
- Known: 5 tests fail on main: xss-allowlist-lint x3 (verified failing before PR #51 too), counter-trap migration 042 and game-config element_matrix (not yet investigated).

## Status (2026-12-01, night)
Deployed: CMS Phase 1-3 (grouped sidebar/drawer nav, category filter, Create-card type picker, related-data panel, optional English name). main = edcac05; edge `api` v28 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s14` (commit d56baa4); rollback refs, do not delete: `s13` (v27)..`s3`. Migration 037 (`cards.name_en`) applied; next new migration = 038. Docs: `docs/ux-ui/CMS_CARD_EXTENSIBILITY_AUDIT_AND_PLAN.md` (Signature owner already = `cards.support.link`; Level 15/40/70/99 are filters, not card types). Not built: Card Type Registry, planned/versioned Effect status, full 12-section editor, compatibility labels (D5).

## Status (2026-11-30, night)
Deployed: Lobby v2 + page frames (Profile/Collection/Shop/History/Ranking/Deck, landscape only; owner art as canvas background, real panels over it), icon set + Kanit/Cinzel fonts, deck builder Lv.40/70 grid, Welcome Gift banner, fuse-field + land-floats-hint fixes (main = see git log; edge `api` v25 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s11` (commit 61f3538); rollback refs, do not delete: `s10` (v24)..`s3`). No migration (next = 035). Not built (no data/system): level/EXP, ranking, daily missions, events carousel, gems, battle pass, Deck 1/2/3 tabs, cost histogram. e2e bot-game checks are intermittent.

## Status (2026-11-27, evening)
Player Avatar deployed (main = see git log; edge `api` v23 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s9` (commit 5ed08c0); rollback refs, do not delete: `s8` (v22), `s7`..`s3`). Migration 034 (`avatars` + `players.avatar_id`, seeded with the 39 Lv15 character cards) applied; next new migration = 035. Profile picker in `/play`, avatars beside LP + lobby (path only, same-origin `/media|/assets`, default SVG fallback), Admin "อวาตาร์" page (upload, active, delete, sync from cards), `GET /api/play/avatars`, `PUT /api/profile/avatar` (+ `/api/play/profile/avatar`). Universe: optional `avatarUrl?` on `ModuleSeat`, unused.

## Status (2026-11-27)
Deployed (main = 7d7f187; edge function `api` v20 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s6` (commit cf515b7); rollback references, do not delete: `s5` (v19), `s4` (v18), `s3` (v17)). Migrations 031-033 applied to production (next new migration = 034).
- 031: Lv15 DEF rebalance (DEF by ATK tier +12/+10/+0 plus chain delta; sim 6/6 archetypes in band; games ~2.6x longer, owner accepted, no damage floor). 032: repair of double-encoded jsonb (`card_effects.config`, `play_rooms.tokens`).
- Root cause of the broken online rooms: the edge postgres.js driver double-encoded jsonb passed through `unsafe()` with a `$n::jsonb` cast; fixed by a custom `types` serializer in `src/edge/index.ts`. PvP rooms work again (owner confirmed 2026-11-27).
- P1 (a Fusion never triggers a Story row between its own two halves) and the element advantage/disadvantage UI on attack targets (green/red) are deployed.
- Game Synergy B7 deployed 2026-11-27 (main = 9a29b44, edge v21 via `tmp-edge-bundle-s7` commit b62efd9, migration 033 applied; rollback ref `s6` = v20). Data-driven: `src/server/play-config.ts` snapshots `g.cfg.synergy` (tiers + members + cap in `game_rules.synergy_cap`) at game creation; `refreshAuras` applies it (>=2 distinct units of a group on one side; max HP only, no instant heal; DEF; per-unit cap HP+10/DEF+4). Among Us = HP+3/DEF+1, others HP+3/DEF 1-2. Lv40+ inherit the chain's Lv15 groups (migration data + runtime fallback). Owner confirmed it shows in game.
- Branch `feature/bot-synergy` (NOT merged, NOT deployed): bot values Synergy when choosing which character to summon (`synergyGain` in `src/engine/bot.ts`). 
- Not on main on purpose: `feature/hardening-1` (login throttle already shipped differently on main with its own migration 018; the branch's 018 would clash; at most cherry-pick the reflect-trap wording). OG-1 backup decrypt test skipped (owner: only if necessary). The 18 missing EVO/FUS images: owner uploads them in the CMS.

## Status (2026-11-26)
Deployed: main = see git log (Bot AI round 2: element-aware, focus-fire, lethal by value, Signature spells; `hit_detail` combat-log event; direct attack cap 60). Edge function `api` v18 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s4` (commit 2279022); rollback references, do not delete: `tmp-edge-bundle-s3` (v17). No migrations. Balance B1/B2/B4/B6 not done (owner chose B3 only). Simulation report: `docs/balance/BOT_AI_COMBO_SIMULATION_RESULTS_2026-11-26.md` (audit branch).

## Status (2026-11-25, evening)
Deployed (main = 872a81e, edge function `api` v17 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s3`; rollback references, do not delete: `tmp-edge-bundle-s2` (v16), `s1` (v15), `r1` (v14)). Migrations 025-030 applied (020 intentionally excluded; next new migration = 031).
- Evolution: Lv40 = 1 Lv15 sacrifice, Lv70 = 2 Lv40, Lv99 = 3 Lv70 (same level as the evolving unit). A used Evolution card goes to the graveyard (not removed from the game); it can be retrieved by any graveyard-retrieval effect whose wording allows it. SPL-006 only retrieves Lv.15 characters, so today no effect retrieves Evolution cards (owner rule 2026-11-25).
- Story runs in the game (directional, multi-modifier). 29 rows: 8 baseline (untouched) + 21 owner-designed (8 positive / 8 negative / 5 mixed, `db/seed/story-21.sql`, applied). The Admin per-card Story form edits several modifiers (Positive/Negative/Mixed).
- 39 Signature Spell/Trap cards (SPL-011..035, TRP-011..024): data-driven (`cards.support`), 300 Point, placeholder art (replace in the CMS). The CMS edits their config in a dropdown panel (`src/engine/support-registry.ts`, `PUT /api/cards/:id/support`, Draft only, audit-logged).
- Rules as data: each new game snapshots LP, hand max, evolution sacrifice, element multipliers and the element matrix (`game_rules`, key `element_matrix`) into `g.cfg` (`src/engine/config.ts`); edits apply to new games only. Slot counts stay fixed (7 + 5).
- All 109 cards are published (2026-11-25). Placeholder art is accepted for now; 18 original images (EVO-002..010, FUS-002..010) are still missing.
- PvP anti-farming IS enforced: the same two profiles earn from at most 3 matches per Bangkok day. Still untested with a real PvP match.
- Open: element advantage UI (green/red); friend's online-room join error needs the exact message; OG-1 backup decrypt test at Toon's home PC; test-game preview in the CMS; Phase H; branch `feature/hardening-1` has 1 commit not on main. Owner will try the Signature editor in production himself.

## Status (2026-11-19)
Branch `feature/cms-effects-c` (NOT merged, NOT deployed): CMS Effect Registry + split editor (system config vs player text, limits/counters, warn-only consistency check, publish gate). Migration `019_effect_config` (adds `card_effects.config jsonb`) is written, NOT applied to production. Deploy order when Toon says "Deploy": apply 019 → deploy edge → merge → verify. Coordinate with `feature/hardening-1` (touches service.ts; migration 018 unapplied).

## Status (2026-11-12)
Deployed 2026-11-12 (main = 34af1cf, edge function `api` v9 via stub -> `edge-bundle.js` on temporary branch `tmp-edge-bundle-g1`, do not delete: rollback reference; previous Vercel production deployment `dpl_4R3yC476BBXQG8byAxKDTyHLRxvJ`):
- Gameplay fixes: buffs last until the unit leaves the field, swap spell works across both sides, graveyard viewer (both sides) + choose the card to revive, green/red ATK/DEF, Evolution pile viewer, purchases auto-added to hand-built Evolution decks.
- Character abilities round F1 (31 of 56 Admin abilities run): `src/engine/effects.ts` parses the exact Admin wordings; everything else stays marked "not active". Remaining: F2 (target selection, 18) and F3 (special cases). See the Gameplay Review doc.
- Known/open: "attack the player and my own unit dies" (item 12) not reproduced yet; Admin Rule Builder still free text.

## Status (2026-11-11)
Live: bot play, online rooms, custom multi-deck manager, evolution deck, shop, rewards, timers/resign, Admin economy panel.
Known / open:
- Online invite link / game-over button now use `/play` (fixed in commit bb4c850, deployed). The game-over button is "กลับหน้าหลัก" (back to lobby), not a rematch.
- Temporary GitHub branch `tmp-edge-bundle` should be deleted (Toon to do it in GitHub).
- Unverified: mobile testing; an earlier blank `/play` page report (suspected cache/extension); Vercel plan cost.
- Anti-farming for PvP points is weak (two accounts can farm).
- PvP anti-farming **Phase 1 (data collection only) is deployed**; production `pvp_matches` was still empty when last checked (no finished PvP match yet): engine action stats + persistent match history (migration 014). Enforcement (pair limit, Match Quality, reward denial) is NOT active; rewards behave as before. Details, stat definitions, approved rules for later phases and deploy order: `docs/PVP-ANTI-FARMING.md`. Changing `src/engine` means rebuilding `public/engine.js` and the edge bundle.
- Playtest release work is on branch `feature/playtest-release` (not merged, not deployed): hides unimplemented character abilities (56 effects exist only as text), resume after refresh, back-to-lobby button, bug-report button that stays hidden until `FEEDBACK_URL` in `public/play.html` is set to the Owner's Google Form. See `docs/PLAYTEST.md` (also the production PvP verification procedure and `node scripts/playtest-e2e.cjs`, a local-only browser test).
- Ideas not done: trap-vs-trap chain, real card art, Universe bridge (EXP/wallet/quests) and actual connection.

## Status (2026-12-16, beginner UX P0/P1 DEPLOYED, web only)
Web only (no migration, edge `api` v64 unchanged; next new migration = 085). Merged `feat/beginner-ux`: bot defaults to easy for first 3 games (until player picks a level), guide has primary "เริ่มสอนเล่น" + "ไว้ทีหลัง", per-chapter tutorial progress (`vcz_tutc`, ✅ + next chapter, lobby button "เริ่มเรียน/เรียนต่อ"), game-over "ก้าวต่อไป" card (`nxsHtml`: recovery code, next chapter, bot games give no Point), recovery-code toast after first purchase, glossary button in Settings (`glossM`). Not done: dedicated "attacked/defend" tutorial chapter (P1-1 full), P2 items. Plan docs on branch `docs/beginner-ux-audit` (not merged).

## Status (2026-12-16, funnel events DEPLOYED)
Deployed 2026-12-16 (owner "Deploy"): migration 085 (`player_events`, RLS on, API roles revoked) applied (next new migration = 086); edge `api` v65 via stub -> `edge-bundle.js` on `tmp-edge-bundle-s51` (commit f760e8c); rollback refs, do not delete: `s50` (v64), `s49`. Web merged to main.
- `POST /api/play/track` (always 200, never errors; allowlisted names/props in `src/server/analytics.ts`, 300/session/hour, 3000/min global, 90-day prune). Client `track()` in play.html: game_opened, profile_created, first_battle_started, battle_started/completed/abandoned, tutorial_step_completed, feature_opened, next_action_selected, client_error. `connection_issue` allowed but not sent yet. Queries: `docs/ux/funnel-queries.sql`. State matrix: `docs/ux/UX_STATE_MATRIX_2026-12-16.md`. Playtest kit: `docs/ux/playtest-kit/`. Owner still to decide: player notice about data collection; real-device + playtest participants; staging load test (declined: cost).
