# Story Mode Hub — Phase 0 audit + Prototype (รออนุมัติจาก Owner)

Prototype: `docs/story/prototype/index.html` (Vercel preview: `/docs/story/prototype/index.html`), screenshots: `docs/story/prototype/shots/`.
สถานะ: **ยังไม่ implement อะไรในเกม** — ไม่มีการเปลี่ยน play.html / server / DB / migration.

## 1. Audit (ของที่มีอยู่)
| ส่วน | ที่อยู่ | สถานะ |
|---|---|---|
| Story registry (หลายเรื่อง) | `src/server/campaign-script.ts` `SCRIPTS` keyed by story id; `campaign_progress(player_id, story_id, duel_id)` | พร้อมหลายเรื่องในระดับข้อมูลแล้ว |
| Flow (pure) | `src/engine/story-flow.ts` (`stepAt/advance/chooseTarget/resumeCursor`) | ใช้ต่อได้ |
| UI | `public/play.html` ~1880–1987: `storyHome/storyOpen/storyStep/stScene/stHub/stDuelPanel/storyDuel/storyEnd` | hub เป็นกริดการ์ดเรียบ ๆ ไม่มีแผนที่/Journal/Quest Log |
| Save/Resume | server: progress ต่อ duel; client: cursor ใน localStorage `vcz_story_<id>` | มีแล้ว |
| Deck | `activeDeck/myIds/myEvoIds/deckProblem/evoProblem/deckList/deckEditor`; server `checkDecksFor` ตรวจซ้ำ | ใช้ซ้ำได้ |
| Fixed deck | `DuelDef.playerDeck` → `PublicDuel.fixedDeck` (จากข้อมูล) | ใช้ระบุด่านที่ข้าม Deck Prep |
| Rewards | `campaign-settle.ts` (10 Point/ชนะ, 100/วัน, ไอเท็มครั้งแรก) | ไม่แตะ |
| Assets | `assets/story/follow-you/` (hub-01..07, card-*, portrait-*, ฉาก) | ใช้ครบใน prototype |

## 2. ช่องว่าง (Gap)
1. **ไม่มี Deck Preparation + ยืนยันบังคับ**: `stDuelPanel` กด "⚔ เริ่มสู้" → `storyDuel()` ทันที, "จัดเด็ค" เป็นทางเลือก (และ `storyEnd` "ลองใหม่" ก็เริ่มซ้ำทันที).
2. ไม่มี World Map / Quest Detail / Battle Briefing / Journal / Quest Log.
3. ไม่มีประวัติรายดวล (วันที่/ผล) → Battle Records ทำไม่ได้ถ้าไม่เพิ่มข้อมูล (ต้องขออนุมัติ API/DB) → ปิดไว้ "Phase ถัดไป".
4. ตำแหน่งหมุดแผนที่ไม่มีใน script → ใน P0 ใช้ค่าคงที่ฝั่ง client ต่อ target id (additive ภายหลังได้ถ้าอนุมัติ).
5. การกลับจากตัวแก้ไขเด็คเดิมเข้า flow: `deckList()` ปิด `#stv`; ต้องเพิ่มจุดกลับ (return hook) ไม่ต้องแก้กติกาเด็ค.

## 3. แผน P0 (หลังอนุมัติเท่านั้น)
Quest Detail → Battle Briefing → Deck Preparation(+checkbox ยืนยัน) → `storyDuel` เดิม; Fixed Deck: แสดงหมายเหตุ + ยังต้องกดยืนยัน. Hub แบบแผนที่แทน `stHub`; Journal/Quest Log เป็นแผงย่อ. ไฟล์ที่กระทบ: `public/play.html` (เฉพาะส่วน story + CSS `#stv`), `tests/` (เพิ่ม e2e/ลินต์), ไม่แตะ `src/server/*`, `db/*`, `src/engine/*` เว้นแต่ขออนุมัติ.
ข้อจำกัด: ไม่เปลี่ยน HP/ATK/LP/กติกา/เศรษฐกิจ/flag; XSS lint → สร้าง DOM ด้วย createElement/textContent.

## 4. แมป UI → แหล่งข้อมูล
| UI | ข้อมูล |
|---|---|
| รายการเรื่อง/ของ x/5 | `GET /api/play/story` (`stories[].items`) |
| บท/ชื่อบท/ของ/ระดับ/รางวัล/ศัตรู | `script` ใน `GET /api/play/story/:id` (public) |
| สถานะเคลียร์ | `cleared[]` (= `campaign_progress`) |
| Point วันนี้ | `daily` |
| Fixed Deck? | `duel.fixedDeck` |
| เด็ค/ตรวจเด็ค | `DS`, `deckProblem`, `evoProblem` (ใน play.html) + server `checkDecksFor` |
| ปลดล็อกตอน 2 | server flow (`advance`: 5/5) — UI ไม่ตัดสินเอง |
| Codex / Battle Records | ไม่มีข้อมูลจริง → ปิด |

## 5. สถาปัตยกรรมหลายเรื่อง (สั้น)
ทุกอย่างผูก `story_id`: registry, progress, localStorage key, route `/story/:id`. เพิ่มเรื่องใหม่ = เพิ่ม script JSON + register; UI เลือกเรื่องที่ Entry เท่านั้น. ตอนนี้แสดงเฉพาะ Follow You; 5 เป้าหมายเป็น quest ใน hub node ไม่ใช่เรื่อง.

## 6. ข้อจำกัดของ prototype
ปุ่ม "จำลองเคลียร์" มีไว้ดู UI เท่านั้น; รายการเด็คใน Deck Prep เป็นตัวอย่างของ UI (ของจริงใช้เด็คผู้เล่น); แนวนอน: ทางลัดเลื่อนดูได้; ยังไม่ทดสอบบนมือถือจริง.
