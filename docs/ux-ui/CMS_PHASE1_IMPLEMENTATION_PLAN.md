# CMS Admin — Phase 1 Implementation Plan (Layout & Navigation)
Date: 2026-12-01 · Based on main = a0d9596 (the handoff said 05ce8d2; main has moved by 3 web-only deploys, none touched `public/admin.html`'s structure except the earlier site-images page n9).
Status: PLAN ONLY. No code changed. Awaiting Toon's approval.

## 1. Current CMS structure (from the real code)
- `public/admin.html` (307 lines, 66 KB, no framework) + `public/admin-tools.js` (generated Effect tools, from `src/admin-entry.ts`) + `public/admin-bulk.js` (`bulkMeta()`).
- Layout: sticky `<header>` (title + `#who` + logout `#lo`), a flat one-row `<nav id="nav">` of 9 buttons rendered by `nav()`, and `<main id="app">` (max-width 900). Every screen is a function that renders into `#app`. `start()` loads `/me`, frames, calls `nav()` then `list()` (the card list is the landing page).
- Roles (`can(p)`): super_admin = all; card_editor = read/write/submit/import; reviewer = read/review; publisher = read/publish; viewer = read. `can('users')` = super_admin only. The server enforces permissions again.
- Auth: token in `sessionStorage('t')`, `api()` helper, `toast()`.

## 2. Existing menus (all must stay)
| id | label | function | main APIs | gate |
|---|---|---|---|---|
| n1 | 🃏 การ์ด | `list()` -> `edit(id)`, `meta(id)`, effects/support editors, status workflow, **embedded**: card search/filter (`#q`,`#st`), + new (`#new`), import panel (`#dry`,`#doimp`,`#ir`), last-10 audit table (`#au`) | /cards, /cards/:id/status, /cards/:id/meta, /import, /audit | read; write/import buttons by `can()` |
| n2 | 👥 ผู้ใช้ | `users()` | /users | users |
| n7 | 🧩 ตั้งค่าละเอียด | `bulkMeta()` (admin-bulk.js) | /cards, /genders, /affiliations, /chains, /cards/:id/meta | read; write by `can('write')` |
| n5 | 🖼 กรอบการ์ด | `frames()` | /frames, /media | write |
| n8 | 🧑‍🎤 อวาตาร์ | `avatars()` | /avatars, /avatars/sync-cards | write |
| n9 | 🖼 รูปในเกม | `siteImgs()` | /site-images, /media | write |
| n4 | ⚙ ระบบเกม | `sys()`: กติกา, สังกัด (Affiliation), Story, สูตร Fusion, ตรวจเด็ค | /rules, /affiliations, /stories, /fusion, /synergies, /deck/check | read; write; users |
| n6 | 🛒 ร้านค้า/ผู้เล่น | `economy()` | /admin/economy(+price, signature-price, grant) | users |
| n3 | 🔑 บัญชีฉัน | `account()` | /me/password | all |

## 3. Mapping old -> new menu
| New group / item | Backed by (existing function) | Notes |
|---|---|---|
| **A Overview** > Dashboard | NEW `dashboard()` (UI only) | counts by status computed from `GET /cards` (real data); recent activity from `GET /audit`. No fake numbers. |
| A > Recent activity | `GET /audit` (limit 50) in a read-only list | |
| A > Review required | `list()` with `filter.status='in_review'` | same filter that exists today |
| A > System health / compatibility | **Coming soon** (read-only note) | needs engine facts; see Section 8 option |
| **B Card Studio** > All cards | n1 `list()` | unchanged |
| B > Create card | `#new` button flow (`edit()` new) | unchanged |
| B > Card types / templates | **Coming soon** (informational text only) | no backend; must not look like a working editor |
| B > Effect Builder | opens `list()` + explains it is inside the card editor | no standalone screen exists |
| B > Card frames | n5 `frames()` | |
| B > Media: อวาตาร์ | n8 `avatars()` | not in the PR #7 menu; proposed home |
| B > Media: รูปในเกม | n9 `siteImgs()` | not in the PR #7 menu; proposed home |
| B > Media library | **Coming soon** | no standalone media API/UI (uploads happen inside editors) |
| B > Import / Export | import panel inside `list()` | scroll/focus to existing panel; no export UI exists |
| **C Game Systems** > Evolution chains | **Coming soon / read-only** | `/chains` is read-only; no editor (known gap 4.4) |
| C > Fusion partners | n7 `bulkMeta()` (per-card partners) | |
| C > Fusion recipes | `sys()` block "สูตร Fusion" | |
| C > Story links | `sys()` block Story (+ per-card in n7) | |
| C > Affiliation & Synergy | `sys()` block "สังกัดเกม" (+ synergies API) | |
| C > Elements | **Coming soon** | matrix needs code/build (gap 4.8) |
| C > Class / Race / Gender | n7 (gender only exists) | race/class: Coming soon |
| **D Game Rules** > Rules overview | `sys()` block "กติกา" | |
| D > Deck validation | `sys()` block "ตรวจเด็ค" | |
| D > Battle / combat rules | `sys()` block "กติกา" | |
| D > Economy / shop (+ players) | n6 `economy()` | gate `can('users')` unchanged |
| **E Publishing** > Draft / Review / Approved / Published / Archived | `list()` with the matching `filter.status` | same filter semantics as today |
| E > Audit history | `/audit` list (see A > Recent activity) | |
| **F Administration** > Admin users & roles | n2 `users()` | gate `can('users')` |
| F > My account | n3 `account()` | |
| F > Audit log | same as E > Audit history | one screen, two entries |

`sys()` is one long page. Items that point into it will call `sys()` then scroll to an anchor (add `id` attributes on the existing `<h4>`s). Its logic is not split or changed.

## 4. Layout proposal (UI only)
- Desktop (>= 900 px): left sidebar with the 6 collapsible groups; main area widens to ~1100 px; sticky header stays.
- Tablet/mobile: sidebar becomes a drawer opened by a hamburger in the header; the current group opens by default.
- Active item highlighted; items the role cannot use are hidden exactly as today (same `can()` checks). Coming-soon items are visible to everyone, marked "เร็ว ๆ นี้", open a static explanation page with no save controls.
- The sidebar lives outside `#app`, so existing screens keep rendering where they do now.

## 5. Files to change
- `public/admin.html` only: CSS block, header markup, `nav()` (new grouped rendering that keeps buttons `#n1..#n9` with the same handlers), `start()` (landing choice), new small functions `dashboard()`, `comingSoon()`, `openAudit()`, anchors on `sys()` headings.
- Optional (decision D3): move the new navigation code to `public/admin-nav.js` — this needs one extra rewrite entry in `vercel.json` (same pattern as `/admin-bulk.js`).
- New test script `scripts/cms-nav-e2e.cjs`. No change to `src/**`, `db/**`, `tests/**` existing, `public/play.html`, `public/engine.js`.

## 6. Must be preserved
Element ids n1-n9, `#q #st #new #items #au #dry #doimp #ir #who #lo #msg #app`; all API paths and payloads; every `can()` gate; token handling; Draft -> In Review -> Approved -> Published -> Archived workflow and its buttons; the e2e scripts' selectors (`#n7`, `#bkt tr[data-row]`).

## 7. Risks
| # | Risk | Mitigation |
|---|---|---|
| 1 | e2e scripts click `#n7` | keep ids; run both existing e2e scripts |
| 2 | Role gating drift (a button shown/hidden differently) | reuse the same `can()` calls; e2e matrix for all 5 roles |
| 3 | Sidebar re-rendered by screens that overwrite `#app` | sidebar outside `#app`; only the active highlight is updated |
| 4 | "Coming soon" screens look like editors | static text only, no inputs/buttons that save |
| 5 | Dashboard numbers wrong/slow | compute from `GET /cards` (108 rows), show loading/error states; no hard-coded values |
| 6 | Changing the landing page surprises editors | decision D1; default = keep Cards as landing |
| 7 | Mobile overflow in card list / tables | test at 390, 768, 1280 px |
| 8 | XSS lint (`tests/xss-*` scan admin.html) | build dynamic markup with `esc()` / constants / DOM APIs |
| 9 | Anchors into `sys()` break if headings change | anchors added next to existing headings, covered by e2e |

## 8. Compatibility indicator (not in Phase 1 unless approved)
The 4 labels (ใช้ในเกมจริง / ใช้เฉพาะหน้า Admin / ข้อมูลออกแบบ / ต้องตรวจสอบ) assert facts about the engine. I can add static labels in a later step for the facts already verified in code and docs (e.g. LP, hand max, evolution sacrifice, element multipliers/matrix, synergy cap are snapshotted into each game; slot counts are fixed and NOT read from rules). Needs Toon's OK because a wrong label would mislead admins.

## 9. Test plan (after approval)
1. `npx vitest run tests/xss-allowlist-lint.test.ts tests/xss-dom.test.ts tests/csp tests/xss-guard.test.ts` and full `npm test` (expect 613 pass, unchanged).
2. Existing browser checks: `PORT=8799 node scripts/cms-effects-e2e.cjs`, `scripts/cms-bulk-meta-e2e.cjs` (in-memory DB, never production).
3. New `scripts/cms-nav-e2e.cjs`: login as each of the 5 roles; assert visible menu = old gating; click every item; no console/page errors; no write request fired by navigation; screenshots at 390/768/1280.
4. Manual: old flows still work (create card, effect edit, status change, import dry-run, frames, avatars, site images, rules, economy, users).
5. Report results as they are; list remaining issues. Draft PR only. No merge, no deploy.

## 10. Decisions needed from Toon
- D1 Landing page after login: Cards (as today, default) or new Dashboard.
- D2 Mobile: drawer menu (recommended) or keep a top bar.
- D3 Code location: inline in admin.html (default, no `vercel.json` change) or `admin-nav.js`.
- D4 Show "Coming soon" entries (Card types, Media library, Evolution chains, Elements, Race/Class, System health)? Recommended yes, clearly marked.
- D5 Allow the static compatibility labels (Section 8) as a separate follow-up?
- D6 Avatars + Game images: placed under Card Studio > Media (not in PR #7) — OK?
Implementation branch would be `feature/cms-phase1-nav` from the latest main; PR #7 stays docs-only.
