# Story Quest & Character Lore

เอกสารส่วนกลางสำหรับเก็บ Canon Lore, Story Quest, บทสนทนา, ภารกิจ และประวัติการอัปเดตเนื้อเรื่องของตัวละครใน VAreCrazy Card Battles

## วัตถุประสงค์

- ใช้เป็นแหล่งข้อมูลหลักในการเขียนและพัฒนา Story Game
- เก็บเนื้อเรื่องเดิมไว้เพื่อย้อนกลับมาอ่านและอ้างอิงได้
- เพิ่มตัวละครใหม่ได้เรื่อย ๆ โดยไม่ทำให้ Lore ของตัวละครเดิมสูญหาย
- แยกข้อมูลที่ยืนยันแล้ว (Canon) ออกจากข้อเสนอหรือรายละเอียดที่ยังไม่ยืนยัน (Draft / TBD)

## โครงสร้างเอกสาร

```
docs/story/
├── README.md
├── FOLLOW-YOU-STORY-SCENES.md
├── characters/
│   └── FOLLOW-YOU.md
└── templates/
    └── CHARACTER-STORY-TEMPLATE.md
```

## Character Lore Index

| Character | Story / Arc | Status | Document |
|---|---|---|---|
| Follow You | The Five Relics — Season 1 | Main plot confirmed; chapter details in development | [FOLLOW-YOU.md](./characters/FOLLOW-YOU.md) |
| Follow You | Story Scene Production Log | Scene sequence, POV, visual rules, and production status | [FOLLOW-YOU-STORY-SCENES.md](./FOLLOW-YOU-STORY-SCENES.md) |

## กติกาการดูแล Lore

1. ข้อมูลที่เจ้าของโปรเจกต์ยืนยันแล้วถือเป็น Canon
2. ห้ามเปลี่ยนหรือขัดแย้งกับ Canon โดยไม่ได้รับการยืนยัน
3. รายละเอียดที่ยังไม่ได้กำหนดให้ระบุเป็น `TBD` หรือ `Proposal` ห้ามเขียนให้ดูเหมือนเป็นข้อเท็จจริง
4. เมื่ออัปเดตเนื้อเรื่อง ให้แก้ไขเอกสารตัวละครที่เกี่ยวข้องและเพิ่มรายการในหัวข้อ Change Log ของไฟล์นั้น
5. อย่าลบประวัติการเปลี่ยนแปลงเก่า เว้นแต่เจ้าของโปรเจกต์สั่งโดยตรง
6. ตัวละครแต่ละตัวต้องมีเอกสารแยกกัน และเพิ่มลิงก์ใน Character Lore Index
7. ชื่อที่ใช้ในช่วงต้นเรื่องและข้อมูลลับสำหรับผู้เขียนต้องแยกให้ชัด เพื่อป้องกันการสปอยล์ผู้เล่นโดยไม่ตั้งใจ

## การเพิ่มตัวละครใหม่

1. คัดลอก `templates/CHARACTER-STORY-TEMPLATE.md`
2. ตั้งชื่อไฟล์เป็นภาษาอังกฤษตัวพิมพ์ใหญ่ เช่น `CHARACTER-NAME.md`
3. บันทึก Canon, ความสัมพันธ์, โครงเรื่อง, Quest และข้อมูลที่ยังไม่ยืนยัน
4. เพิ่มตัวละครลงใน Character Lore Index
5. เก็บข้อมูลเก่าผ่าน Change Log ทุกครั้งที่มีการอัปเดต

## สถานะเอกสาร

- **Canon** — เจ้าของโปรเจกต์ยืนยันแล้ว
- **Draft** — กำลังพัฒนา ยังไม่ถือเป็นข้อเท็จจริงในโลกเกม
- **TBD** — ยังไม่มีการกำหนด
- **Proposal** — ข้อเสนอเพื่อพิจารณา
