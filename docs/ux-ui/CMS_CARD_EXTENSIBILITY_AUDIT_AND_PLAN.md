# CMS Card Creation & Extensibility — Audit + Plan (ขออนุมัติ)

สถานะ: **เอกสารเท่านั้น ไม่มีการแก้โค้ด/DB** · ตอบสเปก "Future Card Creation & Extensibility" ข้อ 12 (A–F) · อ้างอิง PR #7 และแผน Phase 1
ที่มาของข้อมูล: `db/migrations/001–036`, `src/server/api.ts`, `src/server/service.ts`, `src/engine/effect-registry.ts`, `src/engine/support-registry.ts`

## A. Existing Card Data Audit
ตาราง `cards` (001 + เพิ่มต่อใน 006/029): `character_id` (unique), `name`, `card_type`, `level` (1–99), `chain_id` → `evolution_chains`, `evolves_from`, `hp/atk/def`, `has_combo`, `summon_cost` jsonb, `rules_text`, `flavor_text`, `element_id/race_id/class_id/gender_id` → `taxonomy_values`, `media_id` → `media_assets`, `support` jsonb (เฉพาะ spell/trap), `status` (draft→archived), `version_no`. `card_versions` เก็บ snapshot ตอน Published; `audit_log` บันทึกทุกการแก้
ตารางที่ผูกกับการ์ด: `card_effects` (+`config` jsonb จาก 019), `card_affiliations`, `card_story_links`, `card_fusion_partners`, `story_members` (ผูกตาม **evolution chain** ไม่ใช่ตามใบ), `shop_prices`, `card_frames`/frame ตาม level
กฎที่ตรึงอยู่แล้ว: unique (`chain_id`,`level`); character ต้องมี level/hp/atk; Evolution เป็นไปตามสายเดียวกัน

## B. Card Type Mapping
| ในสเปก | ในระบบจริง | หมายเหตุ |
|---|---|---|
| Character Lv15/40/70/99 | `card_type='character'` (Lv15) และ `'evolution'` (Lv40/70/99) แยกด้วย `level` | **Level ไม่ใช่ประเภท** แยกได้ด้วยตัวกรอง ไม่ต้องมี schema ใหม่ |
| Spell / Trap | `'spell'`, `'trap'` | เอนจินอ่านตาม ID + `cards.support` สำหรับ Signature |
| Signature | **ไม่ใช่ประเภทแยก** = spell/trap ที่มี `support` (SPL-011..035, TRP-011..024, 39 ใบ) | ห้ามสร้าง `card_type='signature'`; แยกใน UI ด้วยตัวกรอง "มี support" |
| Fusion | `'fusion'` (006) ผูก `fusion_recipes` | |
| Item | `'item'` อยู่ใน CHECK แต่เอนจินยังไม่ใช้ | CMS-only |
คำถามที่สเปกให้ตรวจ (Signature) ตอบแล้ว: เป็น Spell/Trap ที่ตั้งค่าแบบ data-driven ไม่ใช่ความสามารถผูกกับตัวละคร ฟิลด์ "ตัวละครเจ้าของ Signature" **ยังไม่มีในระบบ** (ดู C)

## C. Field Mapping
สถานะ: ✅ มีครบ · 🔌 มี API ไม่มี UI ในหน้าแก้การ์ด · 🖥 มี UI แต่เอนจินยังไม่ใช้ · ❌ ยังไม่มี · ❓ ต้องตรวจเพิ่ม
| ฟิลด์ | สถานะ | อ้างอิง |
|---|---|---|
| ID, ชื่อ, ประเภท, Level, คำอธิบาย (rules/flavor), HP/ATK/DEF, รูป, Element/Class/Race | ✅ | `POST /api/cards`, `/api/media` |
| ชื่อภาษาอังกฤษ | ❌ | ไม่มีคอลัมน์ (ใช้ taxonomy/ชื่อเดียว) |
| Character artwork แยกจาก Card artwork / Thumbnail | ❌ | มี `media_id` เดียว |
| Gender, Affiliation (เกมที่เล่นร่วมกัน), Story links, Fusion partner | ✅ | **อยู่ในหน้าแก้การ์ดแล้ว** (แผง meta) + หน้า "ตั้งค่าละเอียด" แบบตาราง |
| Tags | ❓ | taxonomy `tag` มี แต่ยังไม่พบ API ผูกต่อการ์ด |
| Effects (trigger/target/condition/duration/limit) | ✅ | `card_effects` + Effect Registry (supported/experimental/deprecated/unsupported) บังคับตอนส่งตรวจ |
| Planned status ของ Effect | ❌ | registry มี 4 สถานะ ไม่มี `planned` |
| Signature config (spell/trap) | ✅ | `PUT /api/cards/:id/support` (Draft เท่านั้น) |
| Signature → ตัวละครเจ้าของ | ✅ | มีแล้วใน `cards.support.link` (chain key) แก้ได้ในแผง Signature ของการ์ด — ไม่ต้องเพิ่มคอลัมน์ |
| Evolution chain / previous card | ✅/🔌 | `evolution_chains`, `evolves_from`, `GET /api/chains`; ยังไม่มี editor สาย |
| Fusion partner | ✅/🔌 | `card_fusion_partners` ผ่าน "ตั้งค่าละเอียด" |
| Fusion recipe | ✅ | `/api/fusion` (+`/check`, `/pair`) ในหน้า "ระบบเกม" |
| Story links | ✅/🔌 | `card_story_links`, `/api/stories` |
| Games played together | ❓ | ตอนนี้ใช้ `card_affiliations.reason` + Game Affiliation (008 seed) — ต้องยืนยันกับ Toon ว่า "เกมที่เล่นร่วมกัน" = Affiliation เดิมหรือข้อมูลใหม่ |
| Event/Activity, Character relationships (แยกจาก Story) | ❌ | ไม่มีตาราง |
| Synergy | ✅/🔌 | `affiliation_synergies` + `/api/synergies` (ผูกตามสังกัด ไม่ใช่ตามใบ) |
| Shop price | ✅ | `shop_prices` (Lv40/70/99 ตั้งในหน้าร้านค้า ไม่ใช่หน้าแก้การ์ด) |
| Card frame | ✅ | `/api/frames` (ตาม level) |
| Preview / Validation | 🖥 บางส่วน | publish gate + consistency check ใน Effect editor; ไม่มี preview การ์ดแบบเกมจริง |
| Workflow Draft→Archived | ✅ | `POST /api/cards/:id/status` |

## D. Card Editor Design (เสนอ)
หน้าเดียว แท็บซ้ายแนวตั้ง (มือถือ = accordion) 12 ส่วนตามสเปก แต่ **ซ่อนส่วนที่ประเภทนั้นไม่ใช้** (conditional) และทุกส่วนมีป้าย 4 สถานะ (ใช้ในเกมจริง / เฉพาะ Admin / ข้อมูลออกแบบ / ต้องตรวจสอบ):
1 Basic · 2 Artwork · 3 Stats (เฉพาะ character/evolution) · 4 Classification · 5 Abilities (Effect Registry เดิม) · 6 Evolution (เฉพาะ character/evolution) · 7 Fusion · 8 Story & Game Connection · 9 Affiliation & Synergy · 10 Shop · 11 Preview & Validation (checklist อ่านอย่างเดียว) · 12 Save & Workflow
ใช้ API เดิมทั้งหมด ส่วนที่ไม่มี backend (EN name, character art, events, relationships) แสดงเป็น "เร็ว ๆ นี้" ไม่มีช่องกรอกจนกว่า Toon อนุมัติ schema

## E. Extensibility Architecture (เสนอ — เริ่มแบบไม่แตะ DB)
1. **Card Type Registry ฝั่งโค้ด** `src/engine/card-type-registry.ts` (แนวเดียวกับ effect-registry/support-registry): ต่อประเภทระบุ `fields` (ใช้/ซ่อน), `hasStats`, `hasArt`, `hasEffects`, `links` (evolution/fusion/story/…), `validators`, `cmsSupport: true`, `engineSupport: 'supported'|'none'` และ `previewLayout`
2. Create-card wizard และ Editor อ่านจาก registry เดียวกัน → เพิ่มประเภทใหม่ = เพิ่มหนึ่งรายการ ไม่ต้องเขียนฟอร์มใหม่
3. **CMS Support ≠ Engine Support**: registry แยกสองธงชัด; ประเภทที่ `engineSupport:'none'` ส่งตรวจ/เผยแพร่ไม่ได้ (เหมือน gate ของ Effect)
4. ประเภทใหม่ที่ต้องการ `card_type` ใหม่ **ต้องแก้ CHECK constraint (migration)** → ขออนุมัติทีละครั้ง; ข้อมูลเดิมไม่ถูกแตะ
5. Effect ใหม่: ใช้ Effect Registry เดิม (เพิ่ม `planned`, version ต่อ entry) — Admin ไม่สร้าง Effect ที่เอนจินไม่รู้จักได้อยู่แล้ว (gate)
6. Template/Preset = ค่าเริ่มต้นใน registry เท่านั้น ไม่ย้อนไปแก้การ์ดเก่า

## F. Implementation Plan
| Phase | งาน | ไฟล์หลัก | DB/API | ความเสี่ยง | ทดสอบ |
|---|---|---|---|---|---|
| 1 | Navigation & Layout (**ทำเสร็จแล้ว, Draft PR**) | `public/admin.html` | ไม่มี | ต่ำ | lint, e2e 5 สิทธิ์, 3 ขนาดจอ |
| 2 | Card Studio: ตัวกรองตาม Level/ประเภท/Signature + หน้า "สร้างการ์ดใหม่" เลือกประเภทก่อน | `admin.html`, `card-type-registry.ts` (ใหม่) | ไม่มี (ใช้ `/api/cards`) | ต่ำ-กลาง: ต้องไม่เปลี่ยนค่าการ์ดเดิม | e2e สร้างทุกประเภท, snapshot การ์ดเดิมไม่เปลี่ยน |
| 3 | Complete Card Editor 12 ส่วน (ใช้ API เดิม) | `admin.html` (+แยกไฟล์ถ้าเกิน), `admin-bulk.js` | ไม่มี | กลาง: ไฟล์ใหญ่ ต้องรักษา XSS lint | lint, e2e ต่อส่วน, ตรวจ PUT payload เดิม |
| 3b | ฟิลด์ที่ขาด (EN name, character art, Signature owner, events, relationships) | service/api + migration 037+ | **ต้องอนุมัติ schema** | กลาง | migration up/down ใน PGlite |
| 4 | Extensible Card Type System | registry + validator | CHECK ใหม่เมื่อมีประเภทจริง | กลาง | unit test registry |
| 5 | Extensible Ability (planned/versioning) | `effect-registry.ts` | rebuild `admin-tools.js` | ต่ำ-กลาง | `cms-effects-e2e` |
| 6 | Preview & Validation (checklist + preview ใกล้เกมจริง) | admin + engine view | ไม่มี | กลาง | e2e + เทียบภาพ |
ทุก Phase: Draft PR, ไม่ merge/deploy จนกว่าจะสั่ง "Deploy"; แก้ `src/engine` ต้อง rebuild `engine.js` + edge bundle ตามขั้นตอนเดิม

## คำถามที่ต้องให้ Toon ตัดสิน
1. "เกมที่เล่นร่วมกัน" = Game Affiliation เดิม (แนะนำ) หรือข้อมูลใหม่?
2. อนุมัติให้ Phase 2 ใช้ตัวกรอง (ไม่เพิ่ม `card_type` ใหม่) สำหรับ Lv15/40/70/99 และ Signature? (แนะนำ)
3. ฟิลด์ที่ขาด (ใน 3b) ต้องการเรื่องไหนก่อน — จะเสนอ migration แยกให้อนุมัติ


## แก้ไขภายหลัง (2026-12-01)
ตารางข้อ C ฉบับแรกจัดตาม API ไม่ได้เช็กหน้าแก้การ์ดจริง จึงระบุว่า Gender/Affiliation/Story/Fusion partner "ไม่มี UI" ผิด — มีอยู่ในหน้าแก้การ์ดแล้ว และ Signature owner มีแล้วใน `support.link` ฟิลด์ที่ขาดจริงมีเพียง ชื่อภาษาอังกฤษ (migration 037 — ทำแล้วใน PR นี้ชุดถัดไป) ส่วนที่ยังไม่แสดงในหน้าแก้การ์ด: Synergy (ต่อสังกัด), ร่างก่อน/หลังใน Evolution, สูตร Fusion ที่เกี่ยวข้อง, Preview/Validation รวม
