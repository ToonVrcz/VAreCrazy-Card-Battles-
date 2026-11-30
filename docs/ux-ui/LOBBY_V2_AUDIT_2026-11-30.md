# Lobby v2 — Phase 0 audit and status (2026-11-30)
Branch `feature/lobby-redesign` (stacked on `feature/lobby-theme`). Presentation only: no engine, API, DB, economy or rules changes. Not merged, not deployed (waiting for owner review).

## Every Lobby element -> existing source
| Section | Source (already in `public/play.html`) | Notes |
|---|---|---|
| World / hero scene | `/assets/arena/spectators.jpg` (the owner-approved band with Nu, Ball, Toon, Add; Toon is centre) | No new art, characters not redrawn. Character model sheets from the handoff are not in the repo yet. |
| Player identity | `ME.name`, `ME.points`, `ME.vrcoin`, `ME.matches`, `ME.matchesToVrcoin`, `ME.avatar.path` (migration 034) | No level / EXP / rank exists in the data -> not shown. Button opens existing `profile()`. |
| Play | `start()` (bot), `createRoom()`, `roomList()`, `joinRoom()` | Same handlers/ids as before (`#lb #lc #lrl #lj #ljb`). |
| Selected deck | `activeDeck()` (local deck store + `deckProblem`) with card art `BY[id].img` | Preview = up to 5 distinct highest-level characters; no active deck -> truthful "random deck" text. Button opens `deckList()`. |
| News / events | none (no API) | Empty state, no fabricated content. |
| Shortcuts | `collection()`, `deckList()`, `shop()`, `matchHistory()`, `profile()` | Ranking has no page (`more()` already lists it as not enabled) -> disabled tile "เร็ว ๆ นี้". |
| Bottom navigation | existing `NAV()` | unchanged. |

## Missing assets / data (not invented)
- Character model sheets, channel emblem, Lobby concept images: not committed on the design branch.
- Events/news source, ranking, player level/EXP: no backend data.

## QA
`xss-allowlist-lint`, `xss-dom`, CSP tests pass; `playtest-e2e` 32/32 (incl. lobby fits Pixel 5 / iPhone 13). Screenshots: `docs/ux-ui/previews/lobby-v2-{desktop,tablet,mobile}.png`. Real-device testing not done. Reduced motion: the only animation (primary button glow) is disabled under `prefers-reduced-motion`.

## Update: owner reference images received (2026-11-30 evening)
- Character sheets (Toon/Ball/Nu/Add), lobby concept, UI board, card back, arena concept saved in `docs/ux-ui/refs/` (references only).
- Hero now uses cut-outs of the four sheets' close-up panels (`assets/lobby/{toon,ball,nu,add}.webp`, background removed automatically; Nu has a small light hair halo - replace with a proper transparent PNG when available). Card back saved as `assets/lobby/cardback.webp` (not used yet).
- Still not built (no data): level/EXP, rank, season, daily missions, events carousel, currency bar with gems. Concept shows them; they need backend/design decisions.

## Update 2: Lobby matches the owner's target image (landscape)
- Landscape (aspect > 1.3, width >= 700): the target art (`assets/lobby/lobby-art.jpg`, `docs/ux-ui/refs/lobby-target.jpg`) is the background of a 1672x941 canvas scaled to fit. Its baked-in nav bar, logo, Play Battle button and artwork are kept; transparent hit-areas make the baked nav and Play Battle clickable.
- Every baked mock-data panel is covered by an opaque real panel at the same position: player (real name/avatar/points/Vrcoin/PvP count), currency, Events & News (empty state), active deck, and a join-by-code panel (replaces the mock daily missions). Ranked is shown disabled ("เร็ว ๆ นี้"); Casual/Room buttons became "สร้างห้อง" / "ห้องสาธารณะ".
- Not real (no data): level/EXP, rank, season, missions, events, gems. Portrait/mobile keeps the stacked layout with the character cut-outs.
- Tests: xss/dom lint 134 pass; playtest-e2e 32/32.

## Update 3: fonts and icons
- Self-hosted fonts (CSP `font-src 'self'`): Kanit 400/600 (Thai + Latin subsets) for body, Cinzel 700 for English gold headings (`assets/fonts/`, ~88 KB, SIL OFL). Applied to Lobby/menu screens only (`body:not(.ingame)`), not the battle UI.
- Gold/purple SVG icon set as CSS data-URIs (`.vi .vi-*`; no JS interpolation, allowed by CSP `img-src data:`): coin, Vrcoin gem, home, collection, deck, shop, ranking, history, profile, news, key, globe, room, help. Replaces emoji in the Lobby, shortcuts and bottom nav.
- Tests: lint/dom/csp 139 pass; e2e 31-32/32 (the "win/lose notice" bot check is intermittent when the machine is loaded; passes on rerun).

## Update 4: deck builder grid + Welcome Gift event
- Deck builder (`deckEditor`): card list became an art grid (like the UI board). The evolution tab now lists ALL Lv.40/70 forms (7 + 2 published, all have images); forms the player does not own are greyed with a lock badge and +/- disabled. Logic unchanged.
- Events & News: banner (`assets/lobby/event-welcome.jpg`, from the owner's arena image) "แจกฟรี 500 แต้ม". This is the existing starter gift (`ECONOMY.starterPoints = 500`, granted once on profile creation) - no backend change, no new claim mechanism. A real claim/campaign system would need a migration + API (anti-farming decision).
- Tests: lint/dom/csp 139 pass; e2e 31-32/32 (the bot-game "win/lose notice" / "stuck" checks are intermittent, timing dependent).

## Update 5 — Page frames (Profile, Collection, Shop, History, Ranking)
- Landscape only: target art is the canvas background; real screen content is moved into an opaque panel over the baked mock data (`pgWrap` in `public/play.html`). Portrait unchanged.
- Real data only: points/Vrcoin, evolution owned/total. No fake level/EXP/rank/season/daily deals/battle pass.
- Ranking = "coming soon" box (no ranking system yet). Deck screens not framed (no Deck art provided).
- Checks: lint/XSS/CSP 139 pass; e2e 33/36 — remaining failures are the intermittent bot-game "stuck"/notice timing checks.
- Previews: `docs/ux-ui/previews/page-*.png`.

## Update 6 — Deck Builder frame
- Deck editor and "My decks" list use the Deck art (target in `docs/ux-ui/refs/target-deck.jpg`). Real editor inside; not built (no data): Deck 1/2/3 tabs, cost histogram/average, recommended decks.
