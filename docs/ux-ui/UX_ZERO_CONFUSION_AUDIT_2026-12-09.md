# VAreCrazy Card Battle — UX/UI Zero Confusion Audit
วันที่: 2026-12-09
ฐานตรวจสอบ: `main` commit `736b6ac934b37522c2ad7afb05cf0020818e125b`
ขอบเขต: ตรวจโครงสร้างและพฤติกรรม UI จาก `public/play.html`, `public/admin.html` และเอกสาร UX ที่มีอยู่
สถานะ: **Audit only — ยังไม่มีการแก้ UI หรือ gameplay code**

## เป้าหมาย
ผู้เล่นใหม่ต้องตอบได้เสมอว่า
1. ตอนนี้อยู่หน้าไหน / อยู่ขั้นตอนไหน
2. ทำอะไรได้บ้าง
3. ทำไมบางอย่างถึงทำไม่ได้
4. ถ้ากดแล้วจะเกิดอะไรขึ้น
5. ผลที่เกิดขึ้นจริงคืออะไร และต้องทำอะไรต่อ

หลักการนี้ใช้กับผู้เล่นที่ไม่เคยเล่นเกมการ์ดมาก่อน โดยไม่ลดความลึกของกติกาสำหรับผู้เล่นเก่า

## สรุปภาพรวมจากโค้ดปัจจุบัน

| พื้นที่ | สิ่งที่มีอยู่แล้วในโค้ด | ช่องว่าง UX ที่ควรตรวจ/ปรับ | ความสำคัญ |
|---|---|---|---|
| Lobby | โปรไฟล์/ยอดเงิน, เลือกความยากบอท, เล่นบอท, จับคู่ด่วน, สร้างห้อง, ห้องสาธารณะ, เข้าด้วยรหัส, เด็คที่ใช้, ประกาศ, ทางลัด, คู่มือ | ทำเส้นทางเริ่มเล่นครั้งแรกให้เด่นเพียงทางเดียว; อธิบายความต่าง Bot / Quick Match / Create Room; แสดงสถานะเด็คพร้อมเล่นและปุ่มแก้ปัญหา | P1 |
| Tutorial / Deck Guide | คู่มือหลายบท, เริ่มสอนเล่น, ข้าม, บท Evolution, Signature, ธาตุ, ข้อได้เปรียบธาตุ, คู่มือจัดเด็ค | ตรวจว่าบทเรียนผูกกับจังหวะจริงในเกมหรือไม่; มีคำอธิบายสั้นขณะผู้เล่นเจอเหตุการณ์; ตรวจคำศัพท์ให้ตรงกันทุกหน้า | P1 |
| Collection | หมวดการ์ด, ตัวกรองธาตุ, ค้นหา/เรียง, สถานะจำนวนที่มี, แผงดูย่อ, รายละเอียดเต็ม, การ์ดที่เกี่ยวข้อง | จัดลำดับข้อมูลในการ์ดให้ผู้เริ่มต้นเห็น “ทำอะไรได้ / ใช้เมื่อไร / ต้องมีอะไร”; อธิบายการ์ดที่ยังไม่มีและวิธีได้มาอย่างสม่ำเสมอ | P1 |
| Deck List | เด็คมือใหม่, สถานะพร้อมใช้/ใช้ไม่ได้, เหตุผล deckProblem/evoProblem, ใช้/แก้/คัดลอก/แชร์/ลบ, จำนวนเด็ค | เปลี่ยนข้อความปัญหาเป็นรายการแก้ทีละข้อ; แยกปุ่มอันตรายอย่างลบ; ยืนยันก่อนลบและแสดงผลที่ตามมา | P1 |
| Deck Builder | เด็คหลัก 40 ใบ, Evolution Deck, ค้นหา, ตัวกรอง, จำนวนการ์ด, สถานะพร้อมใช้, ข้อมูลการ์ด | เพิ่ม progress/checklist ที่บอกสิ่งที่ขาด; แยกข้อผิดพลาด Main Deck กับ Evolution Deck; อธิบายเหตุผลที่เพิ่ม/ลดไม่ได้ ณ จุดกด | P0 |
| Card Detail Popup | ภาพ/กรอบ/ชนิด/เลเวล/ธาตุ/HP/ATK/DEF, ข้อความการ์ด, Story, Synergy, Evolution, Fusion, รายละเอียดสนามปัจจุบัน, ปุ่มการกระทำ | แบ่ง “ความสามารถ”, “เงื่อนไข”, “ผล”, “ความสัมพันธ์” เป็นส่วนชัดเจน; ใช้ภาษาผลลัพธ์ ไม่ใช่เพียงศัพท์ระบบ; ทำความแตกต่างระหว่างข้อมูลฐานกับค่าปัจจุบันให้ชัด | P0 |
| Shop / Draw | โหลดร้าน, หมวดสินค้า, ยอด Point/Coin, ราคา/จำนวนที่มี, การซื้อ/สุ่ม | ก่อนยืนยันต้องแสดงสิ่งที่จะได้รับ, จำนวน, ค่าใช้จ่าย, ยอดคงเหลือหลังซื้อ; แยกการซื้อการ์ดตรงกับสุ่มการ์ด; ป้องกันกดซ้ำขณะรอ | P1 |
| Profile / History / Ranking / Missions / Events | หน้าโปรไฟล์, สถิติ PvP, เปลี่ยนชื่อ/รูป, ประวัติแมตช์, อันดับ, EXP/ภารกิจ, Events | ใช้รูปแบบสถานะ Loading / Empty / Error เดียวกัน; อธิบายเงื่อนไขการนับสถิติและรางวัล; แสดง action ถัดไปเมื่อไม่มีข้อมูล | P2 |
| Room / Matchmaking | สร้างห้อง, สาธารณะ/ส่วนตัว, ตั้งเวลาเทิร์น, รายชื่อห้อง, เข้าร่วม/ชม, พร้อม/รอ, reconnect/timeout logic | ก่อนสร้างห้องสรุปการตั้งค่าทั้งหมด; ในห้องรอแสดงว่าใครต้องทำอะไร; แยก “รอคู่แข่ง”, “พร้อมเริ่ม”, “กำลังแข่ง” | P1 |
| Battle Arena | phase/turn, เลือกการ์ดและเป้าหมาย, attack preview, damage preview, confirm phase, disabled cards, effect event queue, battle FX, float ค่า HP/ATK/DEF, combat event handling | ต้องมีคำอธิบายเหตุการณ์ที่เชื่อมกับ Engine event จริง; แสดงผู้ใช้/เป้าหมาย/ความสามารถ/ผลเปลี่ยนแปลง; ระบุเหตุผลเมื่อเลือกไม่ได้; ป้องกัน animation บังข้อมูลหรือบังปุ่ม | P0 |
| Result / Post-match | game-over / replay และข้อมูล match history/reward | หน้าสรุปควรบอกเหตุผลแพ้ชนะ, เหตุการณ์สำคัญ, รางวัลจริง, ปุ่มเล่นซ้ำ/กลับ Lobby โดยไม่ทำให้เข้าใจว่าบอทถูกบันทึกเป็น PvP | P1 |
| CMS Admin | Login, role permissions, dashboard, card list, card editor, effect/support configuration, audit history, card balance tools | ทำ workflow Draft → Review → Approved → Published ให้เห็นขั้นตอนและผู้รับผิดชอบ; preview ผลในเกม; แสดง validation ที่แก้ไขได้; แยกการเปลี่ยนค่าการ์ดจากการเผยแพร่จริง | P1 |
| Responsive / Accessibility | มี landscape/portrait layout, icon buttons, collapsible filter, aria-label บางจุด, reduced motion บางส่วนใน Lobby | ตรวจขนาด hit target, focus, keyboard, contrast, screen-reader labels, text scaling, reduced-motion ครบทุกหน้ารวม battle popups | P1 |

## จุดที่มีฐานระบบอยู่แล้ว — ห้ามสร้างซ้ำโดยไม่จำเป็น
- คู่มือและ Tutorial มีอยู่แล้ว รวมถึง Deck Guide; ควรตรวจคุณภาพ/บริบท ไม่ใช่สร้างคู่มือชุดใหม่ทันที
- Card Detail มีข้อมูลจำนวนมากและส่วนสัมพันธ์ของการ์ดอยู่แล้ว; งานคือจัดลำดับและแปลข้อมูลให้เข้าใจง่าย
- การตรวจเด็คมี `deckProblem()` และ `evoProblem()`; ควรใช้เหตุผลจาก validator เดิมเป็นแหล่งข้อมูลหลัก
- การต่อสู้มี target selection, attack preview, confirmation, battle events และ FX อยู่แล้ว; ยังต้อง audit ความครอบคลุม/ความสอดคล้อง ไม่ควรสร้างระบบแจ้งเตือนแยกจาก Engine
- หน้า Profile, History, Ranking, Missions, Events และ Room มีอยู่แล้ว
- CMS มีระบบสิทธิ์, Dashboard, Audit, editor และ Effect configuration อยู่แล้ว

## รายการงานที่เสนอ เรียงตามความเสี่ยงต่อความสับสน

### P0 — ทำก่อน
1. **Battle Event Explanation:** ทำ mapping จาก event จริงของ Engine เป็นข้อความผู้เล่นอ่านรู้เรื่อง: ผู้กระทำ → ความสามารถ/การกระทำ → เป้าหมาย → ผลจริง (HP/ATK/DEF/LP/สถานะ) พร้อมลำดับเวลา
2. **Card Detail hierarchy:** สรุปผลการ์ดก่อน แล้วตามด้วยเงื่อนไข/ข้อจำกัด/ข้อมูลเชิงลึก; แยกค่าฐานกับค่าที่เปลี่ยนบนสนาม
3. **Deck Builder guided validation:** checklist แบบระบุ “ขาดอะไร / แก้ตรงไหน / กดอะไรต่อ”; ใช้ validator เดิม ไม่เปลี่ยนกฎ
4. **Target/action clarity:** ก่อนเลือกเป้าหมายบอกจำนวน/ชนิดเป้าหมายที่เลือกได้; disabled action ต้องมีเหตุผลที่หาเจอได้ง่าย

### P1 — ทำถัดไป
5. Lobby first-time path และความแตกต่างของโหมดเล่น
6. Shop purchase confirmation ที่สรุปรายการและยอดคงเหลือหลังทำรายการ
7. Room lifecycle clarity: สร้าง → รอ → พร้อม → เล่น → จบ/หลุด
8. Result screen ที่เชื่อมเหตุผลแพ้ชนะกับรางวัลจริง
9. CMS workflow clarity และ preview/validation

### P2 — ปรับความสม่ำเสมอ
10. Loading / Empty / Error / Success pattern กลางทุกหน้า
11. Responsive, keyboard, focus, contrast, screen reader, reduced motion
12. คำศัพท์ไทย/อังกฤษและรูปแบบตัวเลขให้สอดคล้องกัน

## แผนดำเนินงานที่ปลอดภัย
1. ทำ prototype Card Detail Popup ก่อน เพราะใช้ซ้ำใน Collection, Deck Builder, Shop และ Arena
2. ทำ Battle Event Explanation โดยอ่าน event schema จาก Engine/Server และห้ามคำนวณผลซ้ำใน UI
3. ทำ Deck Builder checklist โดยใช้ validator ปัจจุบัน
4. ปรับ Lobby และ Room flows
5. ปรับ Shop / Result / CMS / consistency
6. ทดสอบ mobile portrait, landscape, desktop และ regression tests

## ข้อจำกัดที่ต้องรักษา
- Audit นี้ไม่ได้อนุมัติให้เปลี่ยนกติกา, HP/ATK, balance, economy, API, database schema หรือ Engine behavior
- ห้ามเดาค่า effect จากข้อความบนการ์ด; ใช้ผลจาก Engine events เท่านั้น
- ห้ามสร้าง UI แสดงข้อมูลที่ backend ไม่มีจริง
- ห้ามลบระบบเดิมจนกว่าจะพิสูจน์ว่าระบบใหม่แทนได้ครบ
- ทำใน feature branch; ไม่แก้ `main` โดยตรง
- ไม่ Merge / Deploy จนกว่าเจ้าของจะตรวจและอนุมัติ

## สิ่งที่ยังไม่ได้ยืนยันจาก Audit แบบ static
- ความเข้าใจของผู้เล่นจริง (ต้องทำ usability test กับผู้เล่นใหม่)
- ทุกเส้นทาง error/timeout/reconnect ใน runtime
- ความถูกต้องของข้อความแจ้งผลทุกชนิดเทียบกับ Engine event schema แบบครบทุก effect
- keyboard/screen-reader/contrast ทุกหน้าจอ
- การทดสอบ device จริงหลายขนาด

## ข้อเสนอสำหรับการเริ่ม implementation
เริ่มที่ **Card Detail Popup (P0-2)** เป็น prototype หนึ่งชิ้น โดยทำเฉพาะ presentation/UI และใช้ข้อมูลจากระบบเดิม ไม่เปลี่ยนกฎหรือข้อมูลเกม จากนั้นให้เจ้าของตรวจหน้าตาและความเข้าใจก่อนขยายไปส่วนอื่น
