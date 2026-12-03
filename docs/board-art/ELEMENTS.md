# ธาตุในเกม (12 ธาตุ) และธีมรูปกระดาน

เกมมี **12 ธาตุ** แต่ทำรูปกระดานแค่ **10 ธาตุหลัก** (กลางและกายภาพไม่มีการ์ดกระดานธาตุ จึงไม่ต้องทำรูป)
แต่ละธาตุมีการ์ด "กระดานธาตุ…" (เวท) และ "กับดักกระดานธาตุ…" รวม 20 ใบ — รูปการ์ดจริงดูได้ที่โฟลเดอร์ `reference/` ให้ทำกระดานให้ **โทนสีและธีมตรงกับรูปการ์ดธาตุนั้น**

| # | ธาตุ (ชื่อไฟล์) | โทนสีหลัก | ธีม/วัสดุพื้นสนาม (อ้างอิงจากรูปการ์ด) | ชนะธาตุ |
|---|---|---|---|---|
| 1 | ไฟ `fire` | ส้มแดง-เหลืองลาวา | ภูเขาไฟ พื้นหินแตกมีลาวาไหล ถ่านร้อน ไฟลุก | ธรรมชาติ พิษ เล่นแร่แปรธาตุ |
| 2 | น้ำ `water` | ฟ้าน้ำเงิน-ฟ้าเทอร์ควอยซ์ | ผืนทะเล คลื่นยักษ์ น้ำวน ฟองน้ำ หินเปียก | ไฟ |
| 3 | สายฟ้า `lightning` | น้ำเงินม่วง + ประกายขาว/เหลือง | พื้นหินแตกมีสายฟ้าแลบ วงรูนไฟฟ้า ท้องฟ้าพายุ | น้ำ |
| 4 | ดิน `earth` | น้ำตาลทอง-ส้มดิน | หน้าผา หินลอย พื้นดินแตกเรืองทอง หินก้อนมีรอยแตกร้อน | สายฟ้า |
| 5 | ธรรมชาติ `nature` | เขียวมรกต-เขียวใบไม้ | วังวนใบไม้ เถาหนาม รากไม้ มอส | น้ำ ดิน |
| 6 | พิษ `poison` | เขียวมะนาวพิษ-เขียวเข้ม | หมอกพิษ กะโหลกควันพิษ หนองบึง ฟองพิษ | สายฟ้า ธรรมชาติ |
| 7 | เล่นแร่แปรธาตุ `alchemy` | ทองเหลือง-ทองอำพัน | นาฬิกาทราย นาฬิกาพก เฟือง วงเวทย์ ขวดทดลอง | พิษ |
| 8 | มืด `dark` | ม่วงเข้ม-ดำ | ทรงกลมมืด หลุมดำ โซ่ เงาหมุนวน หินดำแตกเรืองม่วง | แสง |
| 9 | แสง `holy` | ทองสว่าง-ขาว | ไม้กางเขนมีปีก แสงพุ่งขึ้น รัศมี หินอ่อนขาว-ทอง | มืด |
| 10 | ลม `wind` | ฟ้าอ่อน-ขาว | พายุทอร์นาโด ขนนก กระแสลมวน เมฆ | พิษ |

ธาตุที่ไม่ทำรูป: **กลาง `neutral`**, **กายภาพ `physical`** (ไม่ชนะ/ไม่แพ้ใคร)

หมายเหตุ: ตอนนี้สีแสงเรืองรอบกระดานในเกมของบางธาตุอาจต่างจากโทนข้างบน (เช่น พิษ/สายฟ้า) จะปรับให้ตรงโทนนี้ทีหลัง เมื่อรูปกระดานเสร็จ

## ข้อความเติมในพรอมต์ (คัดลอกไปแทน `<...>`)
- **ไฟ:** `Element: FIRE. Materials: volcanic cracked basalt floor with flowing lava veins and glowing embers. Rune colour: orange-red and yellow.`
- **น้ำ:** `Element: WATER. Materials: wet stone arena floor surrounded by rippling ocean water, whirlpool swirls and foam. Rune colour: bright blue and turquoise.`
- **สายฟ้า:** `Element: LIGHTNING. Materials: cracked dark stone floor with branching lightning arcs and an electric rune circle. Rune colour: electric blue-violet with white-yellow sparks.`
- **ดิน:** `Element: EARTH. Materials: cracked golden-brown earth, rocky cliffs and small floating stones. Rune colour: amber gold.`
- **ธรรมชาติ:** `Element: NATURE. Materials: mossy stone floor with thorny vines, roots and swirling green leaves. Rune colour: emerald green.`
- **พิษ:** `Element: POISON. Materials: toxic swamp floor with bubbling acid pools and drifting poison smoke. Rune colour: lime toxic green.`
- **เล่นแร่แปรธาตุ:** `Element: ALCHEMY. Materials: brass and gold floor plate with clockwork gears, alchemy circle and hourglass motifs. Rune colour: amber gold.`
- **มืด:** `Element: DARK. Materials: black obsidian floor with swirling shadow mist, chains and a faint dark vortex. Rune colour: deep purple.`
- **แสง:** `Element: HOLY. Materials: white marble and gold floor with radiant light rays and a faint winged cross emblem in the border. Rune colour: bright gold-white.`
- **ลม:** `Element: WIND. Materials: floating pale stone with swirling air currents, drifting feathers and cloud wisps. Rune colour: sky blue and white.`
