# Story Mode — Fantasy Adventure Hub & World Map Design Handoff

วันที่จัดทำ: 2026-12-12  
Repository: `ToonVrcz/VAreCrazy-Card-Battles-`  
เจ้าของโปรเจกต์ / ผู้ตัดสินใจสุดท้าย: Toon  
ผู้รับช่วงพัฒนา: Claude

> เอกสารนี้เป็น Design & Implementation Brief สำหรับการพัฒนาหน้าเข้า Story Mode และ Adventure Hub ต่อจากระบบ Campaign/Story Mode ที่มีอยู่แล้วใน repository  
> **ทิศทางภาพและ Layout ที่เจ้าของเลือกแล้ว:** Fantasy Adventure World + Hybrid Hub + World Map  
> เอกสารนี้ไม่ใช่การอนุมัติให้ deploy และไม่อนุญาตให้เปลี่ยนกฎเกมหรือระบบ backend ที่ไม่เกี่ยวข้อง

---

## 1. เป้าหมายของงาน

ออกแบบหน้า Story Mode ให้เป็นจุดเข้าเล่นเนื้อเรื่อง โดยปัจจุบันมีเนื้อเรื่องให้เล่นเพียงเรื่องเดียวคือ **Follow You** ผู้เล่นต้องเลือกเข้าเรื่อง Follow You และเริ่มเล่นตั้งแต่ต้นหรือเล่นต่อจากความคืบหน้าเดิม จากนั้นดำเนินเนื้อเรื่องไปตาม Chapter ตามลำดับ

เมื่อดำเนินถึง Chapter/ช่วงเนื้อเรื่องที่กำหนด ซึ่ง Follow You ต้องออกตามหาของวิเศษ ผู้เล่นจึงจะเข้าสู่หน้าที่ให้เลือกตัวละครเป้าหมายทั้ง 5 คนเพื่อทำภารกิจดวล

1. เห็นเนื้อเรื่อง Follow You เป็นเรื่องเดียวในหน้า Story Mode
2. เริ่มเล่นหรือเล่นต่อจาก Chapter ล่าสุดของ Follow You
3. ดำเนิน Visual Novel และเหตุการณ์ตามลำดับที่ Story data กำหนด
4. เมื่อถึงช่วงเลือกเป้าหมาย จึงเห็นตัวละครที่เลือกไปท้าดวลได้
5. ดูได้ว่าตัวละครใดเคลียร์แล้วและได้รับไอเทมใด
6. เตรียม Deck ก่อนเข้าสู่การต่อสู้
7. ดูความคืบหน้าการเก็บไอเทมและข้อมูลตัวละครที่เกี่ยวข้อง

เป้าหมายหลักคือทำให้ Story Mode มีความรู้สึกเป็น “โลกแห่งการผจญภัย” ไม่ใช่เพียงหน้าเมนูเลือกด่านหรือรายการปุ่มธรรมดา

## 2. Owner Decisions — สิ่งที่ตัดสินใจแล้ว

### 2.1 Visual Direction

**Fantasy Adventure World**

แนวภาพ:
- โลกแฟนตาซีที่มีชีวิต มีป่า เมือง หมู่บ้าน โบราณสถาน ปราสาท และสถานที่พิเศษ
- ใช้ภาพฉากและตัวละครจริงจาก Story assets ใน repository เป็นหลัก
- ให้ความรู้สึกเหมือนกำลังออกเดินทางใน RPG Adventure
- ใช้แสง เวทมนตร์ จุดเรืองแสง และองค์ประกอบแฟนตาซีเพื่อชี้นำจุดหมาย
- ภาพต้องมีรายละเอียด แต่ UI ต้องอ่านง่ายและไม่แย่งความเด่นจากตัวละคร/แผนที่
- หลีกเลี่ยงหน้าตาแบบเมนู CMS, dashboard ธุรกิจ หรือหน้ารายการการ์ดทั่วไป

### 2.2 Layout Direction

**Hybrid Hub + World Map**

ผสม 2 แนวทาง แต่ต้องใช้ให้ถูกจังหวะของเนื้อเรื่อง:
- Story Entry/Hub: แสดงเนื้อเรื่อง Follow You เพียงเรื่องเดียว ให้ผู้เล่นกดเข้าไปเริ่มเล่นหรือเล่นต่อ
- World Map / Target Selection: แสดงภายในเนื้อเรื่อง Follow You เฉพาะเมื่อผู้เล่นดำเนินมาถึง Chapter/ช่วงที่ Story กำหนดให้เลือกตัวละครเป้าหมายทั้ง 5 คน
- Quick Actions เช่น Deck และ Collection ต้องสัมพันธ์กับบริบทของ Follow You และไม่ทำให้เข้าใจว่ามีเนื้อเรื่องแยกหลายเรื่อง

ห้ามนำตัวละครเป้าหมายทั้ง 5 คนไปแสดงเป็นรายการ Story ให้เลือกตั้งแต่หน้าแรกของ Story Mode

### 2.3 สิ่งที่ยังไม่ได้ล็อก

### 2.4 Deck Preparation — Owner Decision

**ทุกครั้งก่อนเริ่ม Story Duel ที่ใช้เด็คของผู้เล่น ผู้เล่นต้องมีโอกาสตรวจสอบ เลือก และจัด Deck ของตัวเองได้**

ข้อกำหนดนี้เป็นมาตรฐานกลางของ Story Mode ทุกเรื่องในอนาคต ไม่จำกัดเฉพาะ Follow You:
- เมื่อผู้เล่นเลือก Quest/คู่ต่อสู้และกำลังจะเริ่ม Duel ให้เข้าสู่ขั้นตอน Deck Preparation ก่อนเริ่มการต่อสู้ทุกครั้ง
- ผู้เล่นสามารถเลือกเด็คที่บันทึกไว้ หรือเข้า Deck Editor เพื่อแก้ไข Main Deck และ Evolution Deck ก่อนยืนยันเริ่ม Duel โดย reuse ระบบเดิมที่มี
- ตรวจสอบความถูกต้องของเด็คด้วย validator และกฎจัดเด็คปัจจุบัน
- หลังยืนยันแล้วจึงเริ่ม Duel โดยส่ง/ใช้เด็คที่ผู้เล่นเลือกตาม flow เดิมของเกม
- หากผู้เล่นย้อนกลับไปแก้เด็คหรือเปลี่ยน Quest ก่อนเริ่ม ต้องไม่เริ่ม Duel โดยไม่ตั้งใจ
- **ข้อยกเว้น:** Duel ที่ Story data กำหนดเป็น Fixed Deck อย่างชัดเจน เช่น opening duel กับ GOD WA ใน Follow You ต้องใช้ fixed deck ตามเดิม และ UI ต้องแจ้งให้เข้าใจว่าไม่สามารถเปลี่ยนเด็คใน Duel นั้นได้
- ห้ามเปลี่ยน deck rules, validation rules, server-authoritative behavior หรือ data/API contract เพื่อรองรับหน้าจอนี้ หากพบข้อจำกัดให้รายงานและรออนุมัติก่อน

การเตรียม Deck เป็นขั้นตอนก่อนเริ่มต่อสู้ ไม่ใช่การบังคับให้ผู้เล่นแก้เด็คใหม่ทุกครั้ง หากผู้เล่นพอใจกับเด็คปัจจุบัน สามารถตรวจสอบและกดยืนยันใช้เด็คเดิมได้

รายละเอียดต่อไปนี้เป็นข้อเสนอเพื่อให้ Claude ทำ design iteration ไม่ใช่ Owner Decision ที่อนุมัติแล้ว:
- ตำแหน่งและขนาดของแต่ละ panel
- รูปแบบแผนที่ (เต็มฉาก, illustrated map, isometric หรือผสม)
- ตำแหน่งเมนูด้านข้าง/ด้านล่าง
- การใช้ modal, drawer หรือหน้าแยกสำหรับรายละเอียด Quest
- การใช้ parallax, animation, particles และ transition
- รูปแบบย่อ/ขยายบนมือถือ
- สีและ typography ขั้นสุดท้าย

Claude ควรทำ mockup/preview ให้เจ้าของตรวจ ก่อนลงรายละเอียด implementation ที่มีผลกับโครงสร้างมาก

---

## 3. Repository Reality — ระบบที่มีอยู่แล้ว

อ่านแหล่งข้อมูลใน repository ก่อนแก้ไข:
- `CLAUDE.md`
- `db/story/follow-you.json`
- `src/engine/story-flow.ts`
- `src/server/campaign*.ts`
- `src/server/story-decks.ts`
- `public/play.html`
- `assets/story/follow-you/`
- `docs/story/art-manifest.md`
- `docs/story/art-map.tsv`
- `docs/story/DECK-BUILDING-RULES.md`
- `docs/story/enemy-decks.md`

ระบบ Story Mode มี implementation อยู่แล้ว ไม่ใช่เริ่มจากศูนย์:
- โค้ดระบบใช้ชื่อ campaign เพราะคำว่า story มีความหมายเดิมในระบบ card Story links
- มี Story lobby / story select / Visual Novel scenes / duel / end flow
- Story content ปัจจุบันอยู่ใน `db/story/follow-you.json`
- Client flow อยู่ใน `src/engine/story-flow.ts` และ exposed เป็น `VCZE.storyFlow`
- UI screens ที่มีอยู่ใน `public/play.html`: `storyHome`, `storyOpen`, `storyDuel`, `storyEnd`
- Server campaign logic อยู่ใน `src/server/campaign*.ts`
- การดวล Story ปกติใช้เด็คของผู้เล่นเอง และต้องให้ผู้เล่นตรวจสอบ/เลือก/จัดเด็คก่อนเริ่มทุกครั้ง (ยกเว้น Duel ที่กำหนด Fixed Deck ไว้ชัดเจน เช่น opening duel)
- แพ้แล้ว retry ได้
- Story duel ปกติชนะได้ 10 Point; rematch ได้; daily cap 100 Point
- Opening duel ไม่จ่าย Point
- เก็บของครบ 5 ชิ้นเพื่อปลดล็อก Chapter 2
- มี Story feature flag ใน Admin และค่าเริ่มต้นเป็น OFF
- Story Mode ถูก deploy ไว้แล้ว แต่ยังปิดการใช้งานอยู่
- เมื่อ switch OFF API ถูก gate ยกเว้น owner preview ตามเงื่อนไขที่ระบุใน CLAUDE.md
- Admin มี Story Deck CMS แล้ว แก้ deck/difficulty/bonus ได้โดยไม่ต้อง deploy

**ข้อกำชับ:** ห้ามสร้างระบบ Campaign ใหม่ทับของเดิม ห้ามเปลี่ยน data contract หรือ flow เดิมโดยไม่ตรวจสอบก่อน ให้ปรับปรุง presentation และเชื่อม UI เข้ากับระบบที่มีอยู่

---

## 4. Story Content — Follow You Chapter 1

ชื่อเรื่อง: **Follow You**  
ชื่อ Chapter: **ตอนที่ 1: ตามหาลูกหมาป่า**  
แกนเรื่อง: Follow You ถูกล่าและสูญเสียพลังจนกลายเป็นลูกหมาป่าตัวเล็ก ต้องรวบรวมของวิเศษ 5 ชิ้นจากตัวละคร 5 คนเพื่อทำพิธีและฟื้นพลัง

### 4.1 ตัวละครหลักและบริบท

- Follow You: ตัวตนที่แท้จริงเป็นสุนัข/หมาป่าสีแดง มีอายุมากกว่า 200 ปี ไม่ชอบผู้คนและไม่ต้องการเป็นผู้นำ
- Copter: มนุษย์จากต่างมิติที่ Follow You อัญเชิญมา มีบุคลิกเป็นมิตรและเข้าสังคมเก่ง
- Alpha Mother: แม่ของ Follow You และผู้นำฝูง ต้องการอำนาจและผู้สืบทอด
- GOD WA: ผู้ที่ Alpha Mother จ้างให้ตามจับ Follow You

### 4.2 Opening Sequence

Opening story ที่มีใน JSON:
1. Alpha Mother วางแผนตามล่า Follow You
2. สั่ง GOD WA ไปจัดการ
3. Follow You เรียก Copter จากต่างโลก
4. Copter พบ Follow You และได้รับการอธิบายสถานการณ์
5. Follow You มอบการ์ดให้ Copter ทดลองใช้
6. GOD WA ตามมาพบและท้าดวล
7. ผู้เล่นดวลกับ GOD WA ใน opening duel
8. หลังเหตุการณ์ดวล GOD WA ใช้ขวดพิษ
9. Copter ถูกส่งกลับมิติเดิม
10. Follow You สูญเสียพลังและกลายเป็นลูกหมาป่าตัวเล็ก
11. Follow You ต้องรวบรวมของ 5 ชิ้นจากตัวละคร 5 คน
12. เปิด hub ให้เลือกเป้าหมายได้อย่างอิสระ

การนำเสนอควรใช้ Visual Novel scene ที่มีอยู่ และไม่ควรเขียนเนื้อเรื่องใหม่หรือเปลี่ยนลำดับโดยไม่ได้รับอนุญาต

### 4.3 Quest Targets / Opponents

เป้าหมายใน hub ตาม JSON ปัจจุบันมี 5 คน:

| ตัวละคร | Duel ID | Card ID | รางวัล |
|---|---|---|---|
| PK | `pk` | `PK-015` | BALL VRCZ Tumbler |
| Guide ten | `guideten` | `1GOKU-015` | TOON VRCZ Shirt |
| LALAPING | `lalaping` | `LALAPING-015` | NU VRCZ Ball |
| BOBO | `bobo` | `BOBO-015` | ADD VRCZ Hat |
| ASUNA | `asuna` | `ASUNA-015` | Relic Stand |

ผู้เล่นเลือกไปหาแต่ละคนได้อย่างอิสระตาม hub targets ในเนื้อเรื่องปัจจุบัน ไม่ควรบังคับลำดับเองใน UI

### 4.4 Chapter 2

มี Chapter 2 ใน JSON แล้ว:
- ID: `c2-ritual`
- ชื่อ: “ตอนที่ 2: พิธี”
- มี 7 nodes
- มีฉากพิธีและ final duel กับ GOD WA
- บทสนทนา/Ending ยังเป็น placeholder หรือโครงสั้น

อย่าแสดง Chapter 2 ว่าเล่นได้ก่อนเงื่อนไข unlock จากระบบจริงสำเร็จ และอย่าสร้างเนื้อหา/เงื่อนไขปลดล็อกใหม่เอง

---

## 5. Screen Proposal — โครงหน้าจอที่ต้องออกแบบ

### 5.1 Main Lobby Entry

Story Mode ควรเป็น entry point ที่มองเห็นได้จาก Main Lobby เดิมเมื่อ feature flag เปิดใช้งาน

แนวทาง:
- แสดง Story Mode เป็น Adventure feature ที่มีภาพ key art
- ใช้ชื่อ Follow You / Adventure
- มีข้อความสั้นชวนให้เล่นต่อ
- CTA เช่น “Enter Adventure” หรือ “Continue Story”
- แสดง chapter/progress ได้ถ้าข้อมูลมีอยู่
- เมื่อ feature flag OFF ต้องคง behavior เดิม: ไม่แสดงปุ่มแก่ผู้เล่นทั่วไป
- ห้าม bypass feature flag เพื่อเปิดให้ผู้เล่นทุกคน

### 5.2 Story Mode Entry — เลือกเข้าเนื้อเรื่อง Follow You

หน้านี้ต้องแสดงเฉพาะเนื้อเรื่อง Follow You เพราะปัจจุบันมี Story ให้เล่นเพียงเรื่องเดียว

แนวทาง:
- ใช้ภาพ key art ของ Follow You เป็นจุดเด่น
- แสดงชื่อเรื่อง Follow You และคำโปรยสั้น ๆ
- ผู้เล่นใหม่เห็นปุ่ม “Start Adventure”
- ผู้เล่นที่มี progress เห็นปุ่ม “Continue Adventure” และ Chapter ล่าสุด
- การกดเข้า Follow You จึงเริ่ม/เล่นต่อ Visual Novel ตามลำดับ ไม่ข้ามไปหน้าเลือกคู่ต่อสู้
- ห้ามแสดง PK, Guide ten, LALAPING, BOBO และ ASUNA เป็น Story แยกหรือเป็นตัวเลือกตั้งแต่หน้านี้

### 5.3 In-Story Adventure Hub / World Map — แสดงเมื่อเนื้อเรื่องเดินทางมาถึงช่วงเลือกเป้าหมาย

หน้าหรือแผนที่เลือกเป้าหมายนี้ไม่ใช่หน้าแรกของ Story Mode แต่เป็นส่วนหนึ่งของเนื้อเรื่อง Follow You ที่จะปรากฏเมื่อผู้เล่นดำเนินถึง Chapter/Story node ที่ต้องรวบรวมของวิเศษ 5 ชิ้น

หน้าดังกล่าวควรแบ่งเป็น 4 visual zones:

**A. Story Header / Progress**
- ชื่อเรื่อง Follow You
- Chapter ปัจจุบัน
- คำอธิบายสั้น ๆ ของเป้าหมาย
- Progress ของไอเทม 5 ชิ้น เช่น 2/5
- CTA “Continue Adventure” หรือ “Resume”
- หากยังไม่เริ่ม ให้ใช้ “Start Adventure”
- ปุ่ม/ลิงก์กลับ Main Lobby

**B. World Map — Primary Visual**
- เป็นพื้นที่ภาพที่ใหญ่ที่สุด
- แสดงจุดหมาย 5 จุดตาม Quest targets
- แต่ละจุดต้องมีตัวละคร/ภาพสถานที่/ชื่อที่ชัดเจน
- จุดที่เลือกได้ต้องแยกจากจุดที่เคลียร์แล้ว
- จุดที่ยัง locked ต้องแสดงเหตุผลหรือเงื่อนไขจากข้อมูลจริง
- แสดง indicator เมื่อได้รับ item จากตัวละครนั้นแล้ว
- การเลือกจุดบนแผนที่เปิด Quest Detail ไม่เริ่ม Duel ทันที
- ใช้ฉากและ assets ใน `assets/story/follow-you/` เป็นหลัก
- อย่าใช้ภาพ placeholder generic แทน artwork ที่มีอยู่โดยไม่จำเป็น

**C. Adventure Side Panel / Quick Actions**
ให้เข้าถึงระบบหลักได้ทันที:
- Deck Preparation
- Collection / Quest Items
- Character Codex
- Battle Records
- Chapter Selection (เฉพาะ chapter ที่ระบบอนุญาต)

บน Desktop อาจเป็น side panel หรือ compact cards  
บน Mobile ให้ปรับเป็น bottom navigation / collapsible panel ตามความเหมาะสม ห้ามทำให้แผนที่เล็กจนใช้งานไม่ได้

**D. Quest / Character Detail**
เมื่อเลือกตัวละครจากแผนที่ ให้เปิด detail panel/modal/page ที่แสดง:
- ภาพตัวละครและชื่อ
- บทเกริ่น/ข้อความก่อนต่อสู้จาก Story data
- รางวัลที่จะได้รับ (เฉพาะข้อมูลจริง)
- สถานะ: Available / Cleared / Locked
- ปุ่มไปขั้นตอน Deck Preparation ก่อนเริ่ม Duel ทุกครั้งสำหรับ Duel ที่ใช้เด็คผู้เล่น
- ปุ่ม “Continue to Deck Preparation” เพื่อไปตรวจสอบ/เลือก/จัดเด็ค
- ห้ามเริ่ม Duel โดยตรงจาก Quest Detail สำหรับ Duel ที่ใช้เด็คผู้เล่น
- หากเคลียร์แล้ว ให้แสดงสถานะและทางเลือก replay ตาม behavior ที่ระบบรองรับ
- ห้ามให้การกดจุดบนแผนที่เริ่มการต่อสู้โดยไม่ผ่านการยืนยัน

### 5.4 Deck Preparation — Required Before Every Player-Deck Story Duel

นี่เป็นขั้นตอนบังคับใน User Journey ก่อนเริ่ม Story Duel ทุกครั้งที่ใช้เด็คของผู้เล่น และต้องออกแบบให้ reuse ได้กับ Story เรื่องใหม่ในอนาคต

ผู้เล่นต้องสามารถ:
- ตรวจสอบเด็คที่กำลังเลือกใช้อยู่
- เลือกเด็คที่บันทึกไว้ (หากระบบเดิมรองรับ)
- เปิด Deck Editor เดิมเพื่อจัด/แก้ไข Main Deck และ Evolution Deck
- เห็นจำนวนการ์ดและสถานะ validation ของเด็ค
- เห็นคำเตือนและเหตุผลจาก validator หากเด็คไม่ถูกต้อง
- กดยืนยันใช้เด็คนี้เพื่อเริ่ม Duel หรือย้อนกลับไปแก้ไข/เปลี่ยน Quest ได้

ข้อกำหนด:
- ต้องแสดง Deck Preparation ทุกครั้งก่อนเริ่ม Duel ที่ใช้เด็คผู้เล่น แม้ผู้เล่นจะเลือกใช้เด็คเดิมโดยไม่แก้ไขก็ตาม
- การเปิด Deck Editor เป็นทางเลือกภายในขั้นตอนนี้ ไม่ได้หมายความว่าต้องแก้เด็คใหม่ทุกครั้ง
- ห้ามเริ่ม Duel ก่อนผู้เล่นยืนยันเด็คที่ผ่าน validation
- Opening duel กับ GOD WA ใน Follow You ใช้ fixed deck ตาม Story data จึงเป็นข้อยกเว้น ต้องแสดง fixed-deck state และไม่เปิดให้เปลี่ยนเด็ค
- Duel อื่นในอนาคตจะเป็น fixed deck ได้ก็ต่อเมื่อ Story data กำหนดไว้อย่างชัดเจน ไม่ใช่เพราะ UI ข้ามขั้นตอน Deck Preparation
- Reuse Deck Editor, deck selection และ validation เดิม ห้ามสร้างกฎ deck ใหม่หรือแก้ deck rules ในงานนี้

### 5.5 Collection / Quest Items

แสดงของวิเศษ 5 ชิ้น:
1. BALL VRCZ Tumbler
2. TOON VRCZ Shirt
3. NU VRCZ Ball
4. ADD VRCZ Hat
5. Relic Stand

แนวทาง:
- แสดงเป็น item collection 5 slots
- แยก acquired / not acquired ตาม progress จริงจาก server
- มีภาพ item ถ้ามี asset ที่ถูกต้อง
- แสดงผู้มอบ/Quest ที่เกี่ยวข้อง
- แสดง progress รวม x/5
- ไม่ hardcode progress ใน client และไม่สร้างสถานะจำลอง

### 5.6 Character Codex

เสนอเป็นหน้ารวบรวมตัวละครที่ผู้เล่นพบใน Story:
- ภาพตัวละคร
- ชื่อและ card reference
- สถานะ discovered / not discovered (ถ้ามี data รองรับ)
- ข้อมูลเรื่องราวที่มีอยู่จริง
- ไม่จำเป็นต้องทำระบบ codex backend ใหม่ในรอบแรก หากยังไม่มี data source ให้เริ่มเป็น UI entry ที่ซ่อน/disabled หรือทำเฉพาะข้อมูลจาก Story JSON โดยไม่บันทึก progress ปลอม

### 5.7 Battle Records

เสนอแสดง:
- ตัวละครที่เคยท้าดวล
- ผลการต่อสู้
- จำนวนครั้ง / วันที่ (ถ้า API ส่งข้อมูล)
- รางวัลที่ได้รับ
- Replay action ตาม behavior เดิม

ก่อนทำ ต้องตรวจสอบว่ามี API / persisted record ที่ใช้ได้จริงหรือไม่ ถ้าไม่มี ให้ระบุว่าเป็น phase ถัดไป ห้ามสร้างข้อมูลสถิติปลอม

### 5.8 Chapter Selection

- แสดง Chapter ที่มีใน Story JSON
- Chapter 1 แสดงตามสถานะจริง
- Chapter 2 locked จนกว่าจะได้ item ครบตามระบบ
- ห้าม hardcode ปลดล็อก Chapter 2 ใน UI
- หากยังไม่มี chapter selection API ให้ใช้ flow เดิมหรือทำเป็น read-only display ก่อน

---

## 6. Suggested User Journey

1. ผู้เล่นเข้า Main Lobby
2. เลือก Story Mode
3. หน้า Story Mode แสดงเนื้อเรื่อง Follow You เพียงเรื่องเดียว
4. ผู้เล่นกดเข้า Follow You แล้วเลือก Start Adventure หรือ Continue Adventure
5. เล่น Visual Novel และ Chapter ต่าง ๆ ตามลำดับของ Story data
6. เมื่อถึง Chapter/Story node ที่กำหนดให้ตามหาของวิเศษ ระบบจึงแสดงหน้า In-Story Adventure Hub / World Map
7. ผู้เล่นเลือกหนึ่งใน 5 ตัวละครเป้าหมาย อ่าน Quest Detail และดูรางวัล
8. กดเตรียมเด็ค (ถ้าเป็น duel ที่ใช้เด็คของผู้เล่น) และยืนยัน Challenge
9. เข้า duel screen เดิม
10. เมื่อชนะ กลับไป Story flow และอัปเดต item/progress จาก server
11. เมื่อเก็บครบ 5 ชิ้น ระบบปลดล็อก Chapter 2 ตาม logic ที่มีอยู่
12. ดำเนินเนื้อเรื่อง Follow You ต่อไปตาม Chapter ที่ปลดล็อก และกลับมายังจุดเลือกเป้าหมายได้ตาม flow เดิม

Flow diagram:

```text
Main Lobby
   |
   v
Story Mode Entry (Follow You only)
   |
   v
Follow You Story Start / Continue
   |
   v
Visual Novel / Chapter Progression
   |
   v
Chapter reaches target-selection node
   |
   v
In-Story Adventure Hub / World Map
   |-------------------------------|
   |               |               |
Target Map     Deck Prep       Collection
   |
   v
Quest Detail
   |
   v
Challenge Confirmation
   |
   v
Existing Story Duel
   |
   v
Existing Story Result / Reward
   |
   v
Continue Follow You Story
```

---

## 7. Visual Design Guidance

### 7.1 Mood

- Fantasy adventure, magical, welcoming, mysterious, playful
- Follow You เป็นตัวละครนำทาง / companion ของผู้เล่น
- ฉากหลังมี depth และบรรยากาศ ไม่ใช่พื้นหลังเรียบ ๆ
- แผนที่ควรดูเหมือนสถานที่ที่เดินทางไปได้จริง
- ใช้ UI frame / panels ที่เข้ากับโลกแฟนตาซี แต่ต้องไม่หนักจนอ่านยาก

### 7.2 Hierarchy

ลำดับความสำคัญ:
1. World / map
2. Current story objective + progress
3. Character quest points
4. Continue / Challenge action
5. Deck / Collection / Codex / Records tools

### 7.3 Avoid

- หน้า Dashboard ที่เต็มไปด้วยกล่องสี่เหลี่ยม
- ตารางรายชื่อศัตรูเป็นองค์ประกอบหลัก
- ปุ่มจำนวนมากที่ไม่มีลำดับความสำคัญ
- ข้อความยาวทับบนภาพ
- สีสดจัดจนเสียบรรยากาศ หรือสีมืดจนอ่านยาก
- ใช้ emoji แทน artwork ตัวละครใน production UI
- ใช้ generic fantasy image แทน asset ของเกม
- ทำให้ผู้เล่นสับสนระหว่างจุดหมายที่เลือกได้กับจุดที่ locked

### 7.4 Motion

เสนอให้ใช้ animation อย่างพอดี:
- จุด Quest ที่พร้อมเล่นมี subtle glow/pulse
- item ที่ได้รับแล้วมี reward reveal สั้น ๆ
- hover/selected state ของจุดหมาย
- transition ระหว่าง Hub กับ Quest Detail
- loading state ที่ไม่ทำให้ผู้เล่นเข้าใจว่าคลิกไม่ติด

ต้องคำนึงถึง performance โดยเฉพาะมือถือ Android และไม่ใส่ particle/animation หนักเกินไป

---

## 8. Responsive Requirements

ต้องออกแบบ mobile-first เพราะผู้เล่นจำนวนหนึ่งใช้โทรศัพท์

### Desktop / Wide
- World map เป็นพื้นที่หลัก
- Story header อยู่ด้านบน
- Quick actions อยู่ด้านข้างหรือแถบล่าง
- Quest detail เป็น side panel ได้

### Mobile / Portrait
- Story header แบบ compact
- World map ต้องเห็นและกดจุด Quest ได้สะดวก
- Quick actions ใช้ bottom navigation หรือ expandable drawer
- Quest detail ใช้ bottom sheet/full-screen panel
- ปุ่ม Challenge และ Prepare Deck ต้องไม่ถูกบัง
- ห้ามใช้ hover เป็น interaction สำคัญเพียงอย่างเดียว

### Mobile / Landscape
- ตรวจสอบ layout ที่มีอยู่ใน `public/play.html`
- รักษาความสามารถในการใช้งาน ไม่ให้ UI บังพื้นที่สำคัญ
- หลีกเลี่ยงการบังคับให้ผู้เล่น scroll แนวนอน

---

## 9. Data / State Mapping Requirements

### Deck Selection / Confirmation

ก่อนเริ่ม Story Duel ที่ใช้เด็คผู้เล่น ให้ trace ระบบเดิมและระบุให้ชัด:
- แหล่งข้อมูลรายการเด็คที่ผู้เล่นบันทึกไว้และเด็คที่กำลังเลือก
- วิธีเปิด Deck Editor เดิมและกลับมายัง Story flow
- จุดที่เรียก deck validator และวิธีแสดง validation errors
- วิธีส่งเด็คที่ผู้เล่นยืนยันไปยัง existing duel flow โดยไม่เปลี่ยน server-authoritative contract
- วิธีระบุ fixed-deck duel จาก Story data (ห้ามเดาจากชื่อศัตรูหรือ UI state)

หากระบบเดิมไม่มีความสามารถบางข้อ ให้รายงานช่องว่างและเสนอแนวทางก่อนแก้ API/DB หรือเพิ่ม migration

ใช้ data source จริง ห้ามสร้าง duplicate state ที่แยกจาก Campaign backend

ข้อมูลที่ควร map:
- Story title / cover / chapter / nodes: `db/story/follow-you.json`
- Duel IDs: `opening-godwa`, `pk`, `guideten`, `lalaping`, `bobo`, `asuna`, `final-godwa`
- Quest target IDs: `pk`, `guideten`, `lalaping`, `bobo`, `asuna`
- Item IDs: `tumbler`, `shirt`, `orb`, `cap`, `relic-stand`
- Item display names: ใช้จาก JSON
- Enemy deck overrides: `story_enemy_decks` / existing story deck service
- Chapter unlock / item ownership / duel state: ใช้ server campaign progress API ที่มีอยู่จริง

ก่อน implement ให้ Claude trace API response และ client state ปัจจุบัน แล้วทำ mapping table สั้น ๆ ว่าแต่ละ UI component ใช้ field ไหนจากแหล่งใด

ถ้า field ที่จำเป็นไม่มี:
1. แจ้งเจ้าของว่าข้อมูลขาดอะไร
2. เสนอ API/data change แยกต่างหาก
3. อย่าเพิ่ม migration หรือเปลี่ยน API contract โดยไม่ได้รับอนุญาต

---

## 10. Implementation Plan

### Phase 0 — Audit (ต้องทำก่อน)
- ตรวจ Story screens ปัจจุบันใน `public/play.html`
- ตรวจ `src/engine/story-flow.ts`
- ตรวจ campaign API และ progress persistence
- ตรวจ asset mapping จริง
- ตรวจ navigation จาก Main Lobby
- สรุปสิ่งที่ reuse ได้ / สิ่งที่ต้องปรับ / สิ่งที่ยังไม่มี
- ห้ามแก้ code ก่อนสรุปผล audit สั้น ๆ

### Phase 1 — Design Prototype
- ทำ Story Adventure Hub mockup/preview
- วาง World Map + 5 Quest markers
- วาง Story header/progress
- วาง Quick Actions
- วาง Quest Detail interaction
- แสดง desktop + mobile responsive
- ใช้ actual story art assets เท่าที่มี
- ส่ง preview ให้ Owner ตรวจ

### Phase 2 — Frontend Implementation
หลัง Owner ยืนยัน prototype:
- ปรับ Story Home/Hub เดิม
- เชื่อม World Map markers กับ Story target data
- เชื่อม Quest Detail กับ existing campaign flow
- เพิ่ม/ปรับ Deck Preparation ให้เป็น required pre-duel step สำหรับทุก player-deck Story Duel โดย reuse deck selection, Deck Editor และ validation เดิม
- รองรับ fixed-deck exception เฉพาะเมื่อกำหนดไว้ชัดเจนใน Story data
- เพิ่ม Collection view โดยใช้ progress จาก server
- เพิ่ม Codex/Records เฉพาะส่วนที่มี data/API รองรับ
- เพิ่ม responsive behavior และ states

### Phase 3 — QA
ทดสอบ:
- Story switch OFF: ผู้เล่นทั่วไปยังไม่เห็น/เข้าไม่ได้
- Owner preview path ทำงานตามเดิม
- Story switch ON: entry แสดงถูกต้อง
- New player / no progress
- Continue existing progress
- Quest available / cleared / locked
- Select each of five targets
- Quest detail does not auto-start duel
- Deck Preparation ปรากฏก่อนทุก Story Duel ที่ใช้เด็คผู้เล่น
- ผู้เล่นเลือกเด็คเดิมและยืนยันได้โดยไม่ต้องแก้ไข
- ผู้เล่นเข้า Deck Editor เพื่อแก้ Main Deck / Evolution Deck แล้วกลับมายืนยันได้
- Validation ป้องกันการเริ่ม Duel ด้วยเด็คที่ไม่ถูกต้อง
- เปลี่ยน Quest หรือย้อนกลับจาก Deck Preparation ได้โดยไม่เริ่ม Duel
- Fixed Deck duel แสดงข้อยกเว้นชัดเจนและไม่เปิดให้เปลี่ยนเด็ค
- Opening duel fixed-deck behavior
- Win / loss / retry / rematch
- Reward ownership and progress update
- Chapter 2 unlock after all 5 items
- Mobile portrait / landscape
- No regression to normal PvP / Lobby / Admin

---

## 11. Acceptance Criteria

ถือว่างานรอบแรกเสร็จเมื่อ:
- [ ] Story Mode ใช้ Fantasy Adventure World visual direction
- [ ] หน้า Story Mode แสดงเนื้อเรื่อง Follow You เพียงเรื่องเดียว
- [ ] ผู้เล่นต้องกดเข้า Follow You ก่อนเริ่ม/เล่นต่อเนื้อเรื่อง
- [ ] World Map / ตัวเลือกเป้าหมายทั้ง 5 ปรากฏเฉพาะเมื่อเนื้อเรื่องเดินถึง Chapter/Story node ที่กำหนด
- [ ] Layout ในช่วงเลือกเป้าหมายเป็น Hybrid Hub + World Map
- [ ] Main Lobby entry ทำงานกับ feature flag เดิม
- [ ] Adventure Hub แสดง Follow You / Chapter / progress จากข้อมูลจริง
- [ ] World Map แสดง Quest targets ทั้ง 5 ตาม data จริง
- [ ] Quest markers แสดงสถานะถูกต้อง
- [ ] กด Quest marker แล้วเห็นรายละเอียดก่อนเริ่มต่อสู้
- [ ] ผู้เล่นเข้า Deck Preparation ได้โดย reuse ระบบเดิม
- [ ] Collection แสดงไอเทม 5 ชิ้นตาม progress จริง
- [ ] Existing Story duel flow ไม่เสีย
- [ ] Chapter 2 lock/unlock ตาม server logic
- [ ] Responsive บนมือถือ
- [ ] ไม่มี mock progress / fake battle records
- [ ] ไม่มีการเปลี่ยน game rules / economy / deck rules
- [ ] Tests ที่เกี่ยวข้องผ่าน และสรุปผลให้ Owner

---

## 12. Hard Constraints — ห้ามทำโดยไม่ได้รับอนุญาต

1. **ห้าม Deploy** จนกว่า Owner จะพิมพ์คำว่า “Deploy”
2. ห้าม push เข้า `main` เพราะ main auto-deploys ผ่าน Vercel
3. ทำงานบน feature branch เท่านั้น
4. ห้าม merge PR เอง
5. ห้ามเปิด Story feature flag ให้ผู้เล่นทั่วไป
6. ห้ามเปลี่ยน game rules, HP, ATK, LP, deck rules, rewards หรือ economy
7. Deck Preparation ต้อง reuse deck selection/editor/validation เดิม ห้ามเปลี่ยนกฎหรือ validation เพื่อให้งาน UI ผ่าน
7. ห้ามเปลี่ยน server-authoritative campaign / duel behavior เพื่อให้ UI ทำงานง่ายขึ้น
8. ห้ามเปลี่ยน DB/API contract หรือเพิ่ม migration โดยไม่ได้รับอนุญาต
9. ห้ามสร้าง Story/Campaign system ซ้ำ
10. ห้ามแทนที่ artwork จริงด้วยภาพ generic หรือ AI-generated โดยไม่ได้รับอนุญาต
11. ห้ามลบ/ย้าย assets เดิมโดยไม่ตรวจ references
12. ห้ามเพิ่ม paid service / ค่าใช้จ่ายใหม่โดยไม่ถาม
13. ห้ามแก้ unrelated modules ใน PR นี้

---

## 13. Expected Handoff from Claude

ก่อนเริ่ม coding:
1. รายงาน audit ของ Story UI / API / assets
2. ระบุไฟล์ที่จะเปลี่ยน
3. ระบุ data source ของแต่ละ UI section
4. ทำ mockup/preview ให้ Owner ตรวจ

หลัง Owner อนุมัติแบบ:
1. Implement บน feature branch
2. สรุปไฟล์ที่เปลี่ยนและเหตุผล
3. รายงาน test commands และผลจริง
4. แนบ preview URL หรือภาพหน้าจอ
5. ระบุ known limitations
6. หยุดรอ Owner ตรวจและสั่งงานต่อ

**อย่าถือว่าเอกสารนี้เป็นคำสั่งให้ deploy หรือเปิด Story Mode ต่อสาธารณะ**

---

## 14. Reference Files

- Deck editor / deck selection / validation modules — Claude ต้อง trace จาก implementation ปัจจุบันก่อนเลือกไฟล์ที่จะ reuse; ห้ามสร้างระบบจัดเด็คซ้ำ

- `CLAUDE.md` — repository rules, Story status, deployment constraints
- `db/story/follow-you.json` — source of truth for Follow You story content, targets, rewards, chapters
- `src/engine/story-flow.ts` — client story flow
- `src/server/campaign*.ts` — server campaign flow/progress
- `src/server/story-decks.ts` — enemy deck integration
- `public/play.html` — current game and Story UI screens
- `assets/story/follow-you/` — Story art
- `docs/story/art-manifest.md` — art notes
- `docs/story/art-map.tsv` — art mapping
- `docs/story/DECK-BUILDING-RULES.md` — enemy deck rules
- `docs/story/enemy-decks.md` — hand-built Story enemy decks

---

## 15. Owner's Current Direction — One-line Summary

**Build Story Mode to support multiple stories in the future, with Follow You as the only currently available story. Players enter a story and progress through its Chapters; target selection appears only at the appropriate in-story node. Before every Story Duel that uses the player's deck, the player must be able to review, select, and optionally edit their own Main Deck and Evolution Deck, then confirm it before the duel. Reuse the existing deck editor, selection, and validation systems. Only explicitly designated Fixed Deck duels (such as Follow You's opening GOD WA duel) bypass player deck preparation. Prototype first, get Owner approval, then implement on a feature branch. Never deploy without the Owner's explicit “Deploy”.**

---

## 16. Shared Story Features — Product Scope & Priority

This section defines the recommended additions for the Story Mode experience. These are shared capabilities for the multi-story architecture, not separate stories or a request to build every feature immediately.

### 16.1 P0 — Core experience for the first implementation

**A. Story Selection Architecture (future-ready, current content remains Follow You only)**
- Build the entry and progress model so additional stories can be added through story data/configuration rather than creating a separate UI/system for each story.
- Each story must own its identity, cover/art references, Chapters, narrative progression, quest state, map/target choices, rewards, and player progress.
- The current Story Selection screen must show Follow You only because it is the only playable story today.
- Do not create placeholder stories, fake cards, or expose the five Follow You opponents as independent stories.
- Do not invent a new DB/API contract. First inspect whether the current campaign data and persistence can support story-scoped progress. If not, document the gap and request approval before changing DB/API.

**B. Story Journal (lightweight panel)**
- Provide a quick-access journal showing the current story, Chapter, latest important event, and current objective.
- Use existing Story JSON and persisted progress only.
- Do not create a second progress store or fabricate history. If historical event data is unavailable, show only current objective/progress and report the limitation.

**C. Quest Log (lightweight panel)**
- Show Main Quest and available objectives with clear states such as Available, In Progress, Completed, and Locked, but only where those states can be derived from existing story data/progress.
- For Follow You, the five item targets appear only after reaching the designated in-story target-selection node.
- Avoid duplicating the World Map: Quest Log is a compact status/reference view; the map remains the visual exploration/selection surface.

**D. Battle Briefing**
- Before the Deck Preparation step, show a concise opponent/encounter briefing: opponent identity/art, story context, known difficulty or battle conditions only when real data exists, and the reward.
- The briefing must not reveal hidden information or invent difficulty labels/conditions.
- Quest Detail → Battle Briefing → Deck Preparation → Challenge Confirmation → existing Duel flow.
- Fixed Deck encounters must be clearly identified and explain that the player cannot change the deck for that encounter.

**E. Battle Result & Continue**
- After a duel, clearly show win/loss, reward earned, and updated objective/story progress using the existing result and server response.
- Provide Retry/Rematch/Continue actions only when supported by the existing flow and current state.
- Do not create a parallel reward or result system.

**F. Save & Resume**
- The player must be able to leave and resume the current Story from the persisted progress already supported by the campaign system.
- Confirm that progress is server-persisted and correctly scoped to the player and story.
- Do not claim a save succeeded until the existing server flow confirms it.

### 16.2 P1 — Add after the core loop is stable

**A. Character Codex**
- A reference panel for characters encountered in the current story.
- Start with data already available in Story JSON/assets.
- Mark undiscovered characters only if discovery state is supported; otherwise omit that status.
- Codex entries must not become story-selection entries.

**B. Reward Gallery / Collection**
- A visual collection of story items and rewards already earned.
- Use actual ownership/progress data. Locked/unearned items may be shown only if the Story data defines them.
- Follow You's five quest rewards and Chapter 2 unlock state must remain consistent with server progress.

**C. Story Replay**
- Allow replay of already-viewed scenes only if existing state/data can safely support it.
- Replay must not award duplicate rewards, repeat progression mutations, or trigger duels accidentally.
- If safe replay is not supported, document it as a later enhancement rather than altering campaign behavior.

### 16.3 P2 — Optional expansion after P0/P1

- **Companion presentation:** show the story's companion/guide (for Follow You, the puppy form) as a visual guide or ambient character. Do not create a new companion gameplay/stat system.
- **World exploration:** add optional locations and environmental interactions only when story content and assets support them.
- **Story achievements:** add achievements only with defined conditions and reliable persisted state. Do not create fake counters or alter rewards/economy.

### 16.4 Recommended Navigation

Keep the primary experience focused and avoid turning Story Mode into a dashboard.

- Story Entry: Story Selection (Follow You only today).
- Inside a selected Story: Chapter/narrative progression.
- At the designated node: In-Story Adventure Hub / World Map.
- Contextual quick panels: Journal, Quest Log, Collection, and Codex (only where supported).
- Before each player-deck duel: Quest Detail / Battle Briefing → Deck Preparation → Confirm → Duel.
- After duel: Result → updated progress → Continue.

Journal and Quest Log should be compact panels/tabs, not mandatory full-screen steps. Do not add all proposed features to the top-level navigation.

---

## 17. Multi-Story Architecture Rules

These rules apply to the shared Story Mode system now and to future stories:

1. Treat a Story as a data-driven content package with a stable story ID; do not identify a story solely by its display name.
2. Keep story-specific Chapters, scenes/nodes, quest targets, map configuration, rewards, and progress scoped to that story.
3. Shared UI components should render from the selected Story's data rather than hardcoding Follow You-specific content into reusable components.
4. Follow You is the only currently playable Story and must remain the only entry shown to players until another Story is explicitly supplied and approved.
5. The five opponents (PK, Guide ten, LALAPING, BOBO, ASUNA) are Follow You quest targets, not Story entries.
6. Do not build a generic content-authoring CMS, multi-story database migration, or new API as part of this UI task unless separately approved.
7. Preserve existing Follow You IDs, progress, rewards, chapter unlock conditions, and campaign behavior.
8. Before implementation, provide a short architecture note identifying which existing structures already support multiple stories and which limitations would require a future approved change.

---

## 18. Claude Execution Directive — Continue Work Through GitHub Handoff

Claude: use this document as the current Owner-approved direction together with `CLAUDE.md`. Continue the work in the repository, not just as a chat recommendation.

### Required workflow

**Step 1 — Re-read and audit**
- Read `CLAUDE.md` and this entire handoff.
- Inspect the current Story implementation, campaign persistence, feature flag, deck selection/editor/validator, duel/result flow, Story assets, and relevant tests.
- Verify the actual current branch and working tree before editing. Do not assume old branch state or commit SHAs are current.
- Produce a concise audit: reusable components, missing capabilities, affected files, data sources, risks, and tests.

**Step 2 — Design proposal / preview**
- Prepare the Story Entry and in-story Adventure Hub/World Map design using the real repository assets.
- Include desktop, mobile portrait, and mobile landscape behavior.
- Include the P0 core journey and show how Journal/Quest Log/Battle Briefing fit without clutter.
- Provide a preview or screenshots and wait for explicit Owner approval before major implementation.

**Step 3 — Implement only after approval**
- Work only on a dedicated feature branch; never work directly on `main`.
- Implement the approved design by reusing existing Story, campaign, deck editor, deck selection, validator, duel, reward, and persistence systems.
- Every player-deck Story Duel must require Deck Preparation and explicit confirmation, even when keeping the currently selected deck unchanged.
- Only a Story-data-defined Fixed Deck encounter may bypass player Deck Preparation.
- Implement P0 first. P1/P2 remain staged unless the Owner explicitly asks to include them in the approved scope.
- Keep Story Mode feature-flag behavior unchanged and OFF for public players unless the Owner separately authorizes enabling it.

**Step 4 — QA and GitHub delivery**
- Run relevant automated tests and the applicable Story/browser E2E checks. If a test hangs or cannot run, report it accurately; do not mark it passed.
- Test new player, resume progress, target selection timing, all five Follow You targets, deck confirmation/editor/validation, fixed-deck opening duel, win/loss/retry, reward/progress persistence, Chapter 2 unlock, feature flag OFF/owner preview, responsive layouts, and regression to normal PvP/Lobby/Admin.
- Commit the approved changes to the feature branch and push them to GitHub.
- Open or update a Draft PR with a clear summary, screenshots/preview, test results, changed files, and known limitations.
- Keep the handoff document updated if implementation decisions materially change.

### Stop conditions / prohibited actions

- Do not deploy, merge, push to `main`, enable the public Story feature flag, or close the Draft PR.
- Do not change game rules, HP, ATK, LP, deck rules, rewards/economy, server-authoritative behavior, DB/API contracts, or add migrations without explicit Owner approval.
- Do not create fake progress, fake battle records, placeholder stories, or unsupported feature states.
- Do not modify unrelated modules or add paid services.
- If a requirement cannot be met within the existing architecture, stop that part, document the exact blocker and proposed options, and ask the Owner. Do not silently work around it.

### Required completion report

When the approved scope is complete, report:
1. GitHub branch and Draft PR URL.
2. Commit SHA(s).
3. Files changed and purpose.
4. Implemented P0 items; explicitly list deferred P1/P2 items.
5. Test commands and exact pass/fail/blocked results.
6. Preview/screenshots and known limitations.
7. Confirmation that no merge, deployment, public feature-flag change, DB/API change, or game-rule change was made unless separately approved.

**The target is a reviewable, tested GitHub Draft PR. “Done” means the work is pushed to the feature branch and documented in GitHub; it does not mean merged or deployed.**
