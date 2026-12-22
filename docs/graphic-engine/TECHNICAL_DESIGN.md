# VAreCrazy CSS Graphic Engine — Audit + Technical Design (v0.1, DEMO)

Status: **Demo only.** Nothing here is loaded by `/play` or `/`. Demo page: `/graphic-demo` (branch `feat/graphic-engine-demo`). Style reference: `reference-style.jpg` (dark cracked obsidian, aged-gold ornate frames, parchment panels, runes, alchemy circles).

Scope guard: presentation layer only. No change to Game Engine, rules, card data, HP/ATK/DEF, DB, API, PvP, rewards or server authority. No new library. No new character artwork (demo uses existing `assets/cards/*.jpg`).

## 1. Current state (audit)
| Area | Today |
|---|---|
| UI code | `public/play.html` ≈ 415 KB single file, vanilla JS + inline CSS; no CSS modules, global class names (`.c`, `.hand`, `.pln`…) |
| Card rendering | `public/card-renderer.js` (SVG, `VCZ`): owner frame image `assets/frame/frame.webp` + data overlay, glyph set, Cinzel/Kanit text fitting |
| Elements | 10 board elements (fire, water, lightning, earth, nature, poison, alchemy, dark, holy, wind) via `--bel` in `body.ingame.bel-*`; the card registry also has `physical`, `neutral` (12 total). 10 landscape + 10 portrait board JPGs in `assets/board/` |
| Animation | 22 `@keyframes` (reveal flip, damage pop-ups, shake, arrow dash, lobby glow, hit flash). Respects `prefers-reduced-motion` globally |
| Backgrounds | Lobby/page frames are baked JPGs (`assets/lobby/*`), arena floor + spectators JPG, element board JPGs |
| Tokens | Colours are hard-coded per rule; no shared design tokens |
| Performance | Mostly static images; no tiering; no off-screen pausing |

## 2. Reusable as-is
Card frame image + `card-renderer.js` (stays the production renderer), element board art (kept as optional bottom layer), Cinzel/Kanit fonts, `--bel` element colours (same values reused as tokens), existing reduced-motion rules, the real-text overlay plates, all character/spell/trap art.

## 3. To build new
Shared token layer; CSS-only card frame variants per level; element kit (colour trio + glyph + aura + signature FX); rarity layers; battle FX overlays (hit, heavy, shield, magic, heal, summon, evolve, buff, trap, victory/defeat); UI kit (panels, 3D button, bars, tabs, slots, toggle, modal, toast, loader); environment layers; quality tiers; JSON config.

## 4. Architecture (the 8 systems share one token set)
```
public/gfx/gfx.css     all 8 layers, namespace vg-, tokens on :root
public/gfx/gfx.js      thin JS: config→CSS vars, card() markup builder (escapes), fx player,
                       tilt, quality tier + FPS probe, off-screen pausing, env/toast helpers
public/graphic-demo.html   demo (not linked from the game)
docs/graphic-engine/   this doc + reference image
```
Proposed production split later: `gfx/tokens.css · card.css · element.css · rarity.css · fx.css · ui.css · env.css · perf.css` (concatenated by the existing esbuild step — no new tooling).

| # | System | Mechanism |
|---|---|---|
| 1 | Card | `.vg-card` (container query: everything in `cqw`, one size var `--cw`), parts `__body/__art/__name/__lv/__el/__info/__stats/__frame`; `data-lv` = 15/40/70/99 frame material; `data-kind` char/spell/trap |
| 2 | Element | `[data-el=x]` sets `--el/--el-hi/--el-lo/--el-glow`; `.vg-gem` icon (CSS mask glyph), `.vg-aura`, `.vg-sig` signature FX per element (embers, ripples, bolt, debris, leaves, bubbles, rune ring, void, rays, streaks) |
| 3 | Rarity | `data-rarity` common / board / rare / mythic: metal, sweep, pointer foil, rotating conic ring + sparkles. Selected: `.sel` (lift + corner brackets + glow) |
| 4 | Battle | `VGFX.play(el,type,{el,dmg})` adds a self-removing `.vg-fx` overlay; types hit, heavy, shield, magic, heal, summon, evolve, buff, trap; `VGFX.banner()` victory/defeat; lunge/dissolve helpers. Purely visual; numbers come from the caller |
| 5 | UI | `.vg-panel` (+ `.parch`), `.vg-btn` (+ `.d3`, `.ghost`, `.el`), `.vg-bar`, `.vg-tabs`, `.vg-slots`, `.vg-toggle`, `.vg-modal`, `.vg-toast`, `.vg-loader`, `.vg-skel` |
| 6 | Environment | `.vg-env[data-env]`: gradient → stone cracks → fog → particles → vignette; 7 themes; optional existing board JPG as base |
| 7 | Performance | `html[data-gfx=high|mid|low|off]`; auto from cores/RAM/hover + 700 ms FPS probe; manual override; `prefers-reduced-motion`; IntersectionObserver pauses off-screen loops; `contain`; `will-change` only on live FX; ≤ 1 blend layer per card on mid |
| 8 | Data-driven | `VGFX.applyConfig(json)` validates (hex colours, safe ids, path whitelist for art) and injects CSS variables; invalid parts skipped + reported |

Naming: `vg-block__part`, state via `data-*` or `.sel/.tilting`; no bare/generic class names → no clashes with play.html. Tokens: `--vg-*` global, `--el*` per element, `--vg-fx-*` quality gates (0/1).

## 5. Recommended prototype look
Obsidian ground, gold ring + corner ornaments, parchment info box, gem-style element/level badges; Lv15 bronze, Lv40 steel + element glow, Lv70 gold + rotating rune ring, Lv99 prismatic ring + crown. See the demo.

## 6. Risks / impact
- Pointer tilt + blend modes cost GPU on weak phones → tiers, tilt off on touch, blend off on low.
- `mask-composite`, `@property`, `color-mix`, container queries need current browsers (2023+); fallback = flat gold ring, no rotation.
- Replacing `card-renderer.js` output is **not** proposed in round 1; engine would wrap/compare first (risk to PvP UI if swapped hastily).
- Demo `vercel.json` adds two rewrites (`/graphic-demo`, `/gfx/*`) — harmless; can be dropped before production.
- Lv99 and alchemy/wind have no dedicated art yet; demo reuses other art (labelled).
- Headless FPS in tests is not a real phone measurement; needs a device test.

## 7. Phased plan
1. (done) Audit + design + separate demo.
2. Owner review → tune look (colours, frame detail, effect strength).
3. Side-by-side compatibility check with `card-renderer.js` (same data → both renderers) on hand/field/deck.
4. Integrate behind a setting (“กราฟิกใหม่” on/off, default off) — presentation only, events from the server drive `VGFX.play`.
5. Replace baked-text art with engine plates/environments page by page; keep fallbacks.
6. Device performance pass (low-end Android), then default on.

## Step 5 — data-driven config (done)
`public/gfx/gfx-config.json` is fetched by the game after gfx.js loads and passed to `VGFX.applyConfig()` (validated: hex colours, safe ids; invalid entries are skipped, failures are silent and the built-in defaults stay).
Override only what you need, e.g. `{"version":1,"elements":{"fire":{"c":"#ff4020","hi":"#ffd08a","lo":"#6a1a05"}},"environments":{}}`.
Changing it needs a normal web deploy (file edit). A CMS editor (DB table + API + edge deploy) is NOT built; the demo page `/graphic-demo` section 8 is the live preview/editor for trying values.
