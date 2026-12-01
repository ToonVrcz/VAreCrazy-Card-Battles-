# VAreCrazy Card Battle — System Overview (2026-12-01)

State: main = 98f0ca5, Supabase edge function `api` v27, migrations up to 036 (next = 037). Live: https://varecrazy-card-battles.vercel.app (game `/play`, Admin `/`).
Stack: TypeScript, Supabase (Postgres + edge function), Vercel (static web + rewrites). Server-authoritative engine; vanilla-JS front end.

## 1. Game rules
- 2 players, LP 100, hand max 5, 7 field slots + 5 back-row slots (spell/trap).
- Main deck 40 cards (max 3 copies, at least 3 Lv.15 characters). Phases: main, battle, end. First player cannot attack on turn 1.
- Damage = ATK - DEF (min 1) with counter-attack; direct attack on the player capped at 60 LP; element multiplier 1.5 / 0.75 (matrix editable in Admin).
- Lv.15 summon is free (1 per turn).
- Evolution: 1 per turn, needs an Evolution card + sacrifice (Lv40: 1 Lv15, Lv70: 2 Lv40, Lv99: 3 Lv70); separate Evolution deck (max 15).
- Fusion: two cards stacked in one slot. Synergy: groups give HP/DEF bonuses (data-driven). Story: paired chains give/lose stats (29 rows).
- Character abilities from Admin (about 52 rows) all run. 35 spells, 24 traps (39 Signature spell/trap cards must be bought). 108 published cards.

## 2. Play modes
- Vs bot (element-aware, focus fire, lethal check, Signature spells).
- Online PvP: create room (private/public, turn length), join by code/link, **Quick Match** (join oldest public waiting room or open one), spectators, **Rematch** (both players accept within 60 s, same room and decks, new match id), **emotes** (6 fixed ids, 1 per 2 s).
- Timers: 90 s turn (3 timeouts = loss), absent over 2 min = loss, resign button, resume after refresh.

## 3. Economy and progression
- Guest profile (secret key in browser, hashed in DB), 500 starter points, avatar.
- PvP match with 6+ turns = 200 points; every 10th match = +10 Vrcoin; same two players earn from at most 3 matches per Bangkok day.
- Shop: Lv40 = 500 points, Lv70 = 100 Vrcoin (Lv99 price not set), max 3 copies per card.
- Level/EXP derived from PvP (EXP = matches x 20 + wins x 30; level = 1 + floor(sqrt(EXP/50))).
- Daily missions (Bangkok day): play 1 (20 pts), win 1 (30), play 3 (50). Only matches that paid the normal reward count. Max 100 points/day. Constants in `MISSIONS` (`src/server/economy.ts`).
- Match history, purchase/ledger history.

## 4. Player UI (`/play`)
Landscape art-based lobby and native portrait UI: Lobby, Collection, Deck builder (Lv40/70 grid), Shop, History, Profile, More. SFX + BGM toggles, fullscreen, eco mode, PWA manifest, `/terms` (Terms + Privacy).

## 5. Admin CMS (`/`)
Cards + effect editor (system config vs player text), Story, Fusion, Synergy, Signature config, rules/element matrix/prices, avatars, frames, **Site images** (lobby headline, header, NPC, 4 event banners, shop banner, optional link), economy and players panels, audit log, login throttle, backup.

## 6. API groups (all under `/api`)
Cards/Admin (auth), `/play/config`, `/play/profile`, `/play/me`, `/play/shop(/buy)`, `/play/matches`, `/play/progress`, `/play/missions/claim`, `/play/images`, `/play/avatars`, `/play/rooms` (+ `/quick`, `/:code`, `/:code/join|ready|start|kick|spectate|leave|act|emote|rematch`, `/rooms/public`).

## 7. Database (main tables)
cards, card_effects, evolution_chains, card_story_links, card_fusion_partners, game_rules, shop_prices, players, player_cards, economy_ledger, play_rooms, pvp_matches, pvp_match_players, avatars, media_assets, site_images (035), mission_claims (036), audit log.

## 8. Not built / open
Ranking and seasons, events, gems, battle pass, deck slots 1/2/3, friends, free-text chat, replay, card packs, Vrcoin top-up, trap-vs-trap chain, the 18 missing EVO/FUS images, Signature placeholder art, Lv99 price, feedback form URL, real-phone testing, Universe connection (adapter prepared only), Admin Rule Builder is still free text.
Decided against: card wagering (risk of alt-account laundering, irreversible loss, legal exposure).

## 9. Ops
Tests: `npm test` (613 tests, about 7 min). Deploy order: apply migrations, deploy edge function (stub importing a commit-pinned `edge-bundle.js`), merge to main, verify. Rollback refs: branches `tmp-edge-bundle-s3`..`s13` (v27 = s13, v26 = s12). Never deploy without the owner's "Deploy".
