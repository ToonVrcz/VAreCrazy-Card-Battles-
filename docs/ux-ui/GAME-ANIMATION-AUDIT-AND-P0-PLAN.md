# Game Animation — Audit and P0 plan
VAreCrazy Card Battles · 2026-12-22 · against `GAME-ANIMATION-SPECIFICATION.md` (section 13 workflow, steps 1-6)
Status: **audit + plan only. No animation code has been changed.** Waiting for owner approval of the P0 plan (section 5).
Method: code reading of `main` (4a8d95f). Nothing below was filmed or run on a real phone; "verified" means traced in code or checked in the local Playwright harness, and "unverified" is stated where it applies.

## 1. How the game produces and shows events today (step 1)
- **Engine** (`src/engine/events.ts`, `game.ts`): every real happening is recorded with `emit(...)` as a structured event `{id, turn, t, p, card, cid, to, v, stat, src, why, hit}`; ids are increasing (`evSeq`), the last 60 are kept, `viewEvents(events, seat)` flips seats per viewer and hides secrets (face-down trap names, cards found in the opponent's deck). Types today: turn_start, phase_battle, turn_timeout, draw, summon, fuse, set_trap, cast, trap_fired, attack, attack_cancelled, attack_returned, dmg, lp, destroyed, swap, buff, heal, poison, noattack, trap_destroyed, revive, protect, search_evo, discard, evolve, evolve_cancelled, hit_detail (with unit uids, element multiplier, ATK/DEF and buff parts), game_over, ability, hand_full, trap_negated, board_cleared.
- **Client** (`public/play.html`): after each `render()` three independent watchers read the same event list, each with its own cursor keyed by room code, and each starts at the newest id when first seen (so a reload or reconnect does not replay old fights):
  - `sfxEvents()` — sounds, centre pop-ups (`popEv`/`showPop`), Signature field lightning, board beams, game-over sound + banner;
  - `hitFloats()` — damage number per `hit_detail` (real value, element multiplier, ATK/DEF parts);
  - `battleFx()` → `fxRun()` — visual effect per event, last 6 new events staggered 320 ms; uses the optional "new graphics" layer (`gfxRun` → `VGFX.play`) when on, otherwise emoji bursts/shots.
  Separately `floats(old)` compares before/after snapshots (`take()`) and floats +/- HP/ATK/DEF numbers (state diff, not event based).
- **State is never delayed by animation**: `render()` draws the confirmed state first; effects are overlays. Online play polls every 1.5 s, so one poll can bring several events; effects of those are staggered, not queued with priorities.
- **Graphic layer** `public/gfx/gfx.js|css`: `VGFX.play` types hit, crit, shield, magic, heal, summon, evolve, buff, trap; `banner` (victory/defeat). Functions `lunge`, `dissolve`, `floatNum`, `tilt`, `toast` **exist but nothing in play.html calls them** (play.html only uses `applyConfig`, `auto`, `banner`, `play`).
- **Sound** `SFX` (WebAudio, synthesised): tick/ok/back, draw, summon, set, cast, attack, hit, destroyed, heal, evolve, fuse, trap, turn, win, lose. On/off setting `vcz_sfx`. Starts only after a user gesture (AudioContext resume).
- **Settings today**: sound on/off, music on/off, "Eco" (`body.eco` switches off ALL animation/transition/shadow site-wide), "new graphics" on/off (`vcz_gfx`), play mode guide/normal/fast (confirmations only). `prefers-reduced-motion` is honoured by `fxOn()` and a few CSS blocks; `gfx.css` has no reduced-motion rule (gap).

## 2. Audit table (step 3 and 4)
Status: **OK** = implemented and traced; **PART** = partial / needs improvement; **NONE** = not found. Real events: see section 1.

| Animation | Status | Real event / trigger | Existing code | Gap / risk | Prio |
|---|---|---|---|---|---|
| Card hover / selected / target highlight | PART | UI state (`sel`, `mode`) | `.c.sel`, `body.tgsel` pulse + floating target labels (`elovSync`), `.c.tg` | works; no lift transition on hand hover, selection pulse only with gfx on | P0 |
| Card draw (deck → hand) | NONE | `draw` (v = count, no card id for the opponent: correct) | sound only (`SFX.draw`), cards just appear | no flight, no deck feedback | P0 |
| Card play / slide hand → board | PART | `summon`, `fuse`, `evolve`, `set_trap` | lifted-card confirm flows (card rises to centre before the action); on arrival `vg-enter` flip-in (gfx on) | no slide from hand/deck slot; opponent's cards just appear; confirm flow exists only for my own actions | P0 |
| Card flip / reveal / set | PART | `set_trap`, `trap_fired`, pack draws | `reveal()` for draws/packs (flip + glow, verified in game), trap pop-up with trap + attacker art | set trap = sound only; trap flip on the board not shown; opponent's set has no visual | P0 |
| Card return to hand / bounce | NONE | bounce ops emit no dedicated event (revive/swap exist) | none | needs a state-diff (unit leaves field, card appears in hand); no event data about destination | P1 |
| Card destroyed / to graveyard | NONE | `destroyed` (card, cid, p; **no uid/slot**) | sound `destroyed`; node vanishes on next render; `VGFX.dissolve` exists, unused | abrupt disappearance; no movement to graveyard pile | P0 |
| Card banished | n/a | game has no banish rule | — | do not build | — |
| Attack declaration / target indication | OK (own) / PART (enemy) | `attack` event; UI `mode.k==='attack'` | dashed attack line + head-to-head popup with predicted result (own); enemy attacks show the same popup stream | no distinct "enemy is attacking X" marker before the hit | P0 |
| Attack movement | PART | `attack`, `hit_detail` | projectile emoji shot (`fxShot`) or gfx hit; `VGFX.lunge` exists, unused | attacker does not move | P0 |
| Impact / hit / defence | OK | `hit_detail` (v, element multiplier) | `gfxRun` hit/shield, fallback burst+shake, `bigShake` | impact "crit" is chosen when damage >= 30: the game has **no critical-hit rule**, spec 5.3 forbids inventing one → rename to "heavy hit" (visual only, no label) | P0 |
| Damage number | OK | `hit_detail` | `hitFloats` (.hf), real value, element advantage and buff parts, non-overlapping | none | — |
| HP change feedback | PART | state diff + `dmg`/`lp` | `floats()` +/- text; LP/HP numbers change instantly | no HP bar / number tween; 360 px portrait not re-checked | P0 |
| ATK / DEF change feedback | PART | `buff` event, state diff | floating +/- text, gfx buff ring, green/red stat colours | no number transition; duplicate float risk between `floats()` and `buff` ring (visual only) | P0 |
| Spell activation / resolution | OK | `cast` | lifted card + target pick, centre pop-up with effect text and targets, gfx magic circle, element beams for board spells | resolution failure ("nothing happened") only as text | P0/P1 |
| Trap reveal / counter | OK | `trap_fired` | pop-up with attacker + trap card, gfx trap | no flip of the face-down card itself | P0/P1 |
| Negate / cancel | PART | `trap_negated`, `attack_cancelled`, `evolve_cancelled` | text pop-ups only (`popEv`) | no shield-break/negate visual; `trap_negated` not mapped in `fxRun` | P1 |
| Shield / protection | PART | `protect` | gfx shield on 0-damage hit only | `protect` event has no visual | P1 |
| Continuous aura | NONE | passive effects (state) | ambient fog/particles only | no per-card aura | P1/P2 |
| Buff / debuff / status icons | PART | `buff`, `poison`, `heal` | rings, ▲▼ bursts, `abilityFx` glow + text, card-detail buff list | no persistent status icon on field card | P1 |
| Summon (normal/special/elemental/Signature) | PART | `summon`, `fuse`, `evolve` | gfx summon ring (element colour), Lv.70+ level flash + shake, Signature lightning (`sigField`) | no summon circle/energy gathering; no difference normal vs special; Legendary showcase missing | P1 |
| Evolution | PART | `evolve` (+ lifted-card flow) | pick unit → sacrifices → confirm with before/after stats, gfx evolve ring, level flash | no gather/burst/reveal sequence on the board | P2 |
| Fusion | PART | `fuse` | both cards shown then merge flash, themed result card | same as Evolution | P2 |
| Turn / phase transition | PART | `turn_start`, `phase_battle` | sound, hint line, turn banner text (`.bn`) | no animated transition; opponent's phase change silent | P1 |
| Victory / defeat | OK (gfx on) | `game_over` / `G.winner` | `gfxEnd` banner + win/lose sound + result screen | with new graphics off: sound + screen only | P1 |
| Level / EXP | PART | `/api/play/progress` after game | progress card on game-over screen | no EXP bar animation | P2 |
| Combo / chain | NONE | no chain rule beyond trap response | — | do not build unless a chain event exists | — |
| Camera zoom / focus | PART | lifted-card flows (centre focus) | — | board zoom not implemented (not needed for P0) | P2 |
| Sound cues | PART | see event list | 14 synthesised cues | no flip/reveal, buff/debuff, phase change, impact variants; independent on/off exists | P1 |
| Animation setting Off / Reduced / On | PART | settings | only Eco (all-or-nothing) and gfx on/off; OS reduced-motion partly | needs 3 levels used by one place; gfx.css must honour reduced-motion | P0 |
| Skip / shorten | PART | UI | confirm popups, result bar auto-closes in 5 s, Eco | no skip for showcases (none are long yet); needed before P2 | P0 |
| Dedup / cancel / reconnect | OK (events) / PART (timers) | event ids + per-room cursors | cursors start at newest id; effects use `setTimeout` and DOM nodes removed by timer | hidden-tab backlog and timer cleanup when leaving the game are unverified | P0 |
| PvP sync | OK by design | `viewEvents(seat)` | both clients read the same ordered event ids; presentation is local | different settings/speeds never touch state (verified: effects are overlays); needs a test for "skip changes nothing" | P0 |

Findings that matter beyond the table:
1. The spec's central controller does not exist: three watchers + `floats()` each decide timing on their own, with `slice(-6)` dropping older effects in a burst and no priority or maximum duration.
2. Existing tools are unused: `VGFX.lunge`, `dissolve`, `floatNum`, `tilt`, `toast` can be reused for P0 without new dependencies.
3. Missing event data (spec 13.5): `destroyed`, `summon`, `fuse`, `evolve` carry card name/id but **no unit uid or slot**, and bounce/return has no event. P0 does not need an engine change: leaving/arriving units are detected from a before/after DOM-state snapshot (a confirmed state transition, spec 3.2), matched by `uid` that every field card already has (`data-uid`). Adding `uid` to events would be additive and safer for same-name duplicates, but needs an engine + edge deploy; recommended later, not required for P0.

## 3. Proposed architecture (reuse, do not duplicate)
- One small pure module `src/engine/anim-queue.ts` (built into `public/engine.js` as `VCZE.animQueue`, tested with vitest like the tournament modules): priority queue, per-sequence max duration, skip-all, cancel on page hide / leaving the game, dedupe by event id, level `full | reduced | off`. No game logic, no DOM.
- Client glue in `play.html` replaces the three separate timers by one dispatcher that feeds the existing effect functions (`fxRun`, `hitFloats`, `abilityFx`, `popEv`) through the queue. The existing effects stay; only their scheduling is unified. Settings key `vcz_anim` (`full|reduced|off`), migrated from `vcz_eco` (eco = off) and OS `prefers-reduced-motion` (= reduced unless the player chose otherwise).
- New card-motion helpers (ghost clone + `transform`/`opacity` only, removed on finish) in `public/gfx/gfx.js` next to the existing ones.

## 4. Risks
- Presentation only: nothing here may write game state; effect failures are wrapped in try/catch so the board always renders.
- Phone performance: ghost clones use transform/opacity, at most 6 concurrent, none when `reduced/off` or when frame probe (`VGFX.auto`) says low quality. Not yet measured on a real phone (owner has cut human tests for now; I will measure with the local harness only and say so).
- `play.html` is one very large file: every change is small and behind the queue; no unrelated refactor.
- Hidden-tab behaviour: queue is flushed (not replayed) when the page becomes visible again.

## 5. P0 plan (steps, in order; each = own branch + preview link + wait for "Deploy")
1. **Controller + settings**: `anim-queue.ts` with tests (priority, max duration, skip, cancel, dedupe, off/reduced); `vcz_anim` setting (Settings page + OS reduced-motion + gfx.css rule); route existing effects through the queue. *Files:* `src/engine/anim-queue.ts`, `src/play-entry.ts`, `public/engine.js`, `public/play.html`, `public/gfx/gfx.css`, `tests/anim-queue.test.ts`.
2. **Card motion**: draw flight (deck → hand, mine and opponent's), hand/deck → board slide for summon/set/fuse/evolve of both players, set-trap face-down placement. *Files:* `play.html`, `public/gfx/gfx.js`.
3. **Destroy + graveyard**: before/after snapshot → ghost dissolves and slides to the graveyard pile (`VGFX.dissolve` reused); also covers cards leaving the field to hand (bounce) as a plain slide.
4. **Attack feedback**: attacker lunge (`VGFX.lunge`) on `attack`, "enemy attacking" marker on the target, impact unchanged; replace the inferred "crit" (damage >= 30) by a neutral heavy-hit visual.
5. **Numbers**: HP / LP / ATK / DEF number tween and HP bar transition from the state diff; one float per underlying event (merge `floats()` with `buff`/`heal` events).
6. **Spell/Trap resolution**: map `trap_negated`, `attack_cancelled`, `protect` to a negate/shield visual; keep current pop-ups.
7. **Verification**: vitest for the queue; Playwright harness scenarios (bot game 844x390, 390x844, 1280x720) for draw, summon, attack, destroy, spell, trap, skip, reduced, off; "skip/off leaves identical final state" check; run the xss lint and the existing suites. Report files, behaviour, results, known limits.

Out of P0 (kept for later priorities): summon circles and elemental variants, buff/debuff status icons, turn/phase transition, extra sounds, Evolution/Fusion cinematics, Legendary showcase, camera focus, EXP bar.

## 6. Questions for the owner
1. Approve the P0 plan above (or tell me what to cut)?
2. Setting names: "Animation: เต็ม / ลดลง / ปิด" replacing Eco — OK? (Eco players keep "off".)
3. Add `uid` to battle events later (additive, needs engine + edge deploy)? Not needed for P0.

## 7. Owner/Ball feedback 2026-12-22: concerns, 3 speed tiers, 4 systems

Principle (Ball): keep the game spectacular; the system must make it fast and smooth, not drop the effects because it is a web game.

### 7.1 The 5 concerns and where they stand
| Concern | Answer in the design | Status |
|---|---|---|
| 1. Animations stacking | Priority + queue (7.3, 7.4): one sequential lane for story beats, a parallel lane for small ones | Built (P0 step 1, `src/engine/anim-queue.ts`) |
| 2. Animations slow the game | 3 speed tiers (7.2); per-job time cap 1500 ms; `skip()` on new game/leave; max 12 waiting jobs | Cap + skip built; tiers need tagging of each job |
| 3. Phones cannot cope | Adaptive performance (7.5): fewer particles/blur/shadow by device and live FPS | Partly built in `VGFX` (tier high/mid/low, FPS probe); queue does not use it yet |
| 4. PvP must not depend on animation | Animation reads the finished game state/events only and never feeds back; final state identical at every level | Built and checked in e2e (final DOM equal for full/reduced/off) |
| 5. Slow first load | Asset loading (7.6): load effects on demand | Partly built (gfx files lazy-load) |

### 7.2 Three speed tiers (targets, tune after real-device tests)
| Tier | Length | Examples |
|---|---|---|
| Quick | 0.1-0.4 s | select, hover, number change, draw flight |
| Standard | 0.4-0.9 s | summon, attack, spell, destroy, cancelled effect |
| Cinematic | 1-2 s | Evolution, Fusion, Signature card |

Rule: a Cinematic job may be skipped by a tap and is shortened to Standard when more than 2 jobs are waiting (so 5 cards in a row never take 5 s). Player setting stays Full / Reduced / Off (built, `vcz_anim`).
Today's code roughly fits: step 5 numbers + step 2 flights = Quick, steps 3/4/6 = Standard; existing lift-card flows and Lv.70/99 entrance = Cinematic and are not yet on the queue (to do).

### 7.3 Animation Priority System
Each job carries `priority` (already in the queue). Proposed classes: P1 game-result (win/lose, LP hits 0) > P2 cinematic (Evolution/Fusion/Signature) > P3 combat (attack, hit, destroy, cancelled) > P4 card movement (summon, draw) > P5 numbers/ambience. Rules: a higher class may pre-empt lower waiting jobs; P5 never blocks anything; jobs of the same event id are deduplicated. Needed change: tag lift-card flows + Lv.70/99 entrance with P2 and route them through the queue.

### 7.4 Animation Queue System
Built: lanes `seq`/`par`, per-job cap, `settle()` always runs once (restores the real card/DOM), overflow drops lowest-priority first, `skip()` clears everything. Needed: a "catch-up" mode (when more than 3 jobs wait, play each at half length) and a hard guarantee test that the final DOM equals the no-animation DOM after a burst of 20 events.

### 7.5 Adaptive Performance
Use the existing `VGFX.quality` (tier from device cores/memory + a live FPS probe, events `vg:quality`). Proposal: the queue reads the tier: high = full particles; mid = half particles, no blur; low = no blur/shadow, one particle layer, Standard jobs shortened. Runtime check: if the measured FPS stays under 40 for 3 s, step the tier down once and never back up in that match. Player can still force a level in Settings. Needs a real-phone test (not done).

### 7.6 Asset Loading System
Today: `/gfx/*` lazy-loads when new graphics are on; card art is loaded by `<img>`; sounds on first use. Proposal: (a) classes: core (board, card back, fonts) at start; per-element effect sheets, level frames and cinematic art only when the first card needing them is on the board or in hand; (b) preload the next likely assets in idle time (opponent deck elements once the match starts); (c) never block a render on an effect asset: if it is not ready, play the Quick fallback; (d) report load time per asset class in `track()` events to find slow ones. Needs an inventory of current asset sizes before choosing budgets.

### 7.7 Proposed next steps (each own branch + preview link, wait for "Deploy")
1. Tag every existing job with tier + priority class and move lift-card flows / Lv.70-99 entrance onto the queue.
2. Catch-up mode + burst test (20 events: final DOM identical, total time under a cap).
3. Queue reads `VGFX.quality`; FPS step-down.
4. Asset inventory + lazy loading by element/level.
Open question to owner: is a Cinematic skip-by-tap acceptable, and should Cinematic be auto-shortened when many jobs are waiting (suggested yes)?
