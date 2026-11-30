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
