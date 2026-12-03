# Board art kit — รูปกระดานแต่ละธาตุ (VAreCrazy Card Battle)

> อ่านคู่กับ **`ELEMENTS.md`** (12 ธาตุในเกม โทนสี ธีม และข้อความเติมพรอมต์ของแต่ละธาตุ) และรูปการ์ดจริงใน **`reference/`**
> ทำรูปเฉพาะ 10 ธาตุหลัก (ไม่ต้องทำ กลาง/กายภาพ)

เกมวางรูปกระดาน **เต็มพื้นที่กระดาน** (ยืดให้พอดี) ใต้การ์ดทั้งหมด ถ้าไม่มีรูปของธาตุนั้นเกมจะใช้สีธาตุเดิมแทน
ต้องทำ **2 รูปต่อ 1 ธาตุ**: แนวนอน (`-land`) และแนวตั้ง (`-port`) — 10 ธาตุ = 20 ไฟล์ (ทำทีละธาตุได้)

## ชื่อไฟล์ (ตัวพิมพ์เล็กทั้งหมด) วางที่ `public/assets/board/`
| ธาตุ | แนวนอน | แนวตั้ง |
|---|---|---|
| ไฟ | `fire-land.jpg` | `fire-port.jpg` |
| น้ำ | `water-land.jpg` | `water-port.jpg` |
| สายฟ้า | `lightning-land.jpg` | `lightning-port.jpg` |
| ดิน | `earth-land.jpg` | `earth-port.jpg` |
| ธรรมชาติ | `nature-land.jpg` | `nature-port.jpg` |
| พิษ | `poison-land.jpg` | `poison-port.jpg` |
| เล่นแร่แปรธาตุ | `alchemy-land.jpg` | `alchemy-port.jpg` |
| มืด | `dark-land.jpg` | `dark-port.jpg` |
| แสง | `holy-land.jpg` | `holy-port.jpg` |
| ลม | `wind-land.jpg` | `wind-port.jpg` |

## ขนาดและรูปแบบ
- **แนวนอน:** 3000 × 2000 px (อัตราส่วน 3:2) ไฟล์ JPG คุณภาพ ~85 ไม่เกิน ~600 KB
- **แนวตั้ง:** 2320 × 2000 px (อัตราส่วน ~1.16:1 เกือบสี่เหลี่ยมจัตุรัส) JPG ไม่เกิน ~600 KB
- ใช้ sRGB, ไม่ต้องโปร่งใส (เป็น JPG)
- วาดแบบ **มองจากด้านบนตรงๆ แบบแบน (top-down, flat)** ห้ามใส่เปอร์สเปคทีฟเอง เพราะเกมเอียงกระดานให้เองอยู่แล้ว (แนวนอนเอียง ~56°, แนวตั้ง ~14–24°)
- **ห้ามใส่ตัวหนังสือ/โลโก้/ชื่อธาตุ** ในรูป (ชื่อธาตุเกมแสดงเป็นป้ายแยกด้านบนอยู่แล้ว)
- **ห้ามวาดกรอบช่องการ์ด ช่องกองการ์ด แผงหิน หรือสี่เหลี่ยมใดๆ ที่ดูเป็นช่อง** เกมวาดกรอบช่องเองตามตำแหน่งจริง ถ้าภาพมีกรอบของตัวเองจะซ้อนและเหลื่อม พื้นตรงกลางต้องเป็นพื้นสนามต่อเนื่อง เรียบ คอนทราสต์ต่ำ ส่วนลายเด่นอยู่ที่ขอบนอก มุม และแถบกลาง

## ตำแหน่งช่องการ์ด (ต้องรู้ก่อนวาด)
ดูไฟล์ `template-landscape.png`, `template-portrait.png` (กรอบช่องการ์ดตามจริง ลบเลเยอร์ guide ออกก่อนส่งออก)
และ `preview-*-with-cards.png` (ตัวอย่างที่มีการ์ดวางทับ) พิกัดละเอียดอยู่ใน `layout.json` (หน่วย px ของรูปขนาดฐาน 1500×1000 / 1160×1000; เทมเพลตเป็น 2 เท่า)

- ลำดับจากบนลงล่าง: **ช่องเวท/กับดักของศัตรู (5)** → **สนามตัวละครศัตรู (7)** → **สนามตัวละครเรา (7)** → **ช่องเวท/กับดักของเรา (5)**
- **แนวนอน:** มีช่องกองการ์ด (สุสาน/เด็ค/อีโว) ลอยทับที่ขอบซ้าย-ขวา ตามกรอบสีเหลืองในเทมเพลต
- **แนวตั้ง:** ไม่มีช่องกองการ์ดบนกระดาน (ไปแสดงในแถบผู้เล่น) และแถวสนามสองฝั่งอยู่ชิดกันมาก
- **ขอบเขตที่การ์ดบัง:** การ์ดบังพื้นที่ส่วนใหญ่ของกระดาน ลวดลายสำคัญควรอยู่ **ระหว่างช่อง / ขอบนอก / แถบกลาง** และบริเวณใต้ช่องควรเป็นลายเรียบ-คอนทราสต์ต่ำ เพื่อไม่ให้การ์ดอ่านยาก
- ให้ **ด้านบน** ของรูปเป็นฝั่งศัตรู ด้านล่างเป็นฝั่งเรา
- ฝั่งซ้าย/ขวาควรสมมาตร (ผู้เล่นมองจากฝั่งเดียวกันเสมอ ไม่มีการกลับด้านรูป)

## เกมใช้อย่างไร
`.pln::before` (CSS) วางรูปด้วย `background: url(...) center / 100% 100%` อยู่ใต้การ์ด เหนือพื้นหลังสนามเดิม
ขอบกระดานยังมีเส้นสีธาตุ + แสงเรืองบางๆ เพิ่มจากเกม และช่องว่างจะมีเส้นขอบสีธาตุ


---
## แผนที่ช่อง: ช่องไหนใส่อะไร (สำคัญที่สุด)
ทุกช่องคือ **การ์ดที่วางทับรูปกระดาน** ดังนั้นพื้นที่ในกรอบช่องจะถูกบัง ลวดลายเด่นๆ ให้อยู่นอกกรอบ (ในช่องว่างระหว่างช่อง/ขอบ/แถบกลางระหว่างสนามสองฝั่ง)
ในภาพเทมเพลตแต่ละช่องเขียนป้ายกำกับไว้แล้ว: `OPP` = ฝั่งศัตรู (ด้านบนของรูป), `YOU` = ฝั่งเรา (ด้านล่างของรูป)

### แนวนอน — รูป 1500×1000 (ทำที่ 3000×2000 ให้คูณพิกัดด้วย 2)
| แถว | ใส่อะไร | จำนวนช่อง | ช่องแรกเริ่มที่ x,y | ขนาดช่อง กว้าง×สูง | ระยะห่าง |
|---|---|---|---|---|---|
| back_opp | บนสุด — ช่อง **เวท/กับดักวางคว่ำ ของศัตรู** | 5 | 373, 34 | 130×195 | 26 |
| field_opp | ถัดลงมา — ช่อง **การ์ดตัวละคร ของศัตรู (สนาม)** | 7 | 147, 244 | 150×225 | 26 |
| field_me | ถัดลงมา — ช่อง **การ์ดตัวละคร ของเรา (สนาม)** | 7 | 147, 548 | 150×225 | 26 |
| back_me | ล่างสุด — ช่อง **เวท/กับดักวางคว่ำ ของเรา** | 5 | 373, 784 | 130×195 | 26 |

| กองการ์ด | ตำแหน่ง x,y | ขนาด |
|---|---|---|
| กองสุสาน ศัตรู | 190, 34 | 118×190 |
| กองเด็ค ศัตรู | 1192, 34 | 118×190 |
| กองอีโว ศัตรู | 30, 244 | 118×190 |
| กองอีโว ของเรา | 1352, 548 | 118×190 |
| กองสุสาน ของเรา | 190, 784 | 118×190 |
| กองเด็ค ของเรา | 1192, 784 | 118×190 |

### แนวตั้ง — รูป 1160×1000 (ทำที่ 2320×2000 ให้คูณพิกัดด้วย 2)
| แถว | ใส่อะไร | จำนวนช่อง | ช่องแรกเริ่มที่ x,y | ขนาดช่อง กว้าง×สูง | ระยะห่าง |
|---|---|---|---|---|---|
| back_opp | บนสุด — ช่อง **เวท/กับดักวางคว่ำ ของศัตรู** | 5 | 171, 19 | 156×231 | 9 |
| field_opp | ถัดลงมา — ช่อง **การ์ดตัวละคร ของศัตรู (สนาม)** | 7 | 12, 262 | 154×231 | 9 |
| field_me | ถัดลงมา — ช่อง **การ์ดตัวละคร ของเรา (สนาม)** | 7 | 12, 506 | 154×231 | 9 |
| back_me | ล่างสุด — ช่อง **เวท/กับดักวางคว่ำ ของเรา** | 5 | 171, 750 | 156×231 | 9 |

แนวตั้ง **ไม่มี** ช่องกองเด็ค/สุสาน/อีโวบนกระดาน (ทั้งสามกองแสดงในแถบผู้เล่นนอกกระดาน) พื้นที่ซ้าย-ขวาของแถวเวท/กับดักเว้นว่างได้ใช้วาดลวดลายเด่นได้

## พรอมต์สำหรับส่งให้ ChatGPT (คัดลอกได้เลย แนบ template-*.png ด้วย)
```
You are making a flat, top-down game board background for a mobile fantasy card game (VAreCrazy Card Battle).
Element theme: <ELEMENT e.g. FIRE>. Output a JPG, NO text, NO logos, NO UI, NO perspective (the game tilts it itself).
I attach a template image. Match its exact aspect ratio and size (<3000x2000 landscape | 2320x2000 portrait>).
The template rectangles only mark where real cards will be placed. DO NOT paint any card slots, card frames, outlines, panels, boxes or pile areas - the game draws all frames itself. The area under the rectangles must be one continuous, calm, dark-to-mid, low-contrast floor texture with no slot-like shapes.
Slots (top to bottom): row 1 = 5 face-down spell/trap slots (opponent); row 2 = 7 character slots (opponent); row 3 = 7 character slots (player); row 4 = 5 spell/trap slots (player).
Landscape only: yellow rectangles at the left/right edges are the graveyard, deck and evolution piles.
Put the strong decorative details in the gaps between slots, around the outer border, and in the horizontal band between row 2 and row 3 (centre line).
The top half belongs to the opponent and the bottom half to the player; keep the design left-right symmetric and do not mirror or rotate it.
Style: rich, painterly fantasy arena floor made of <element materials>, glowing runes in the element colour, dark vignette at the edges, readable under bright card art.
```


## บทเรียนจากรูปไฟรอบแรก
รูปแรกสวยแต่ GPT วาดกรอบช่องการ์ดมาเองและวางไม่ตรงตำแหน่งจริง (ช่องสนามแคบกว่า แถวล่างสูงกว่า ~3% กองการ์ดเป็นเสาข้างละ 3 ช่อง) จึงใช้ไม่ได้ ให้ทำใหม่แบบ **ไม่มีกรอบช่อง** ลายเด่นอยู่ที่ขอบนอกและมุมเท่านั้น (ใช้รูปรอบแรกเป็นตัวอย่างสไตล์ ขอบรอบนอก คริสตัล ธง ได้)

### พรอมต์แก้ภาพ (ส่งต่อในแชทเดิมพร้อมรูปรอบแรกให้ GPT)
```
Please redo this board without any card slots. Keep the same style, lava floor, torches, banners and crystals on the outer border and corners,
but REMOVE every card frame, slot outline, panel and pile box from the middle area.
Fill the whole central area (roughly 10% to 90% of the width and 4% to 98% of the height) with one continuous, calm, dark red cracked-stone/lava floor texture with low contrast, no rectangles, no tiles shaped like cards.
Keep the horizontal ornament band in the centre. Keep it perfectly left-right symmetric. No text. Same canvas size (3:2 landscape).
```
