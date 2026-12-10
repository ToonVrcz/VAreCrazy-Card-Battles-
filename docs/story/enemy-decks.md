# Story Mode — enemy decks (Follow You)

Proposal for the owner to review. Numbers come from `npx tsx scripts/story-enemy-sim.ts 100` (100 games per pairing, seats alternate, seed card data, no DB). **The "player" side is also driven by the game bot**, which plays more mechanically than a person, so treat the rates as a rough guide. Win rate = how often the player deck beats the enemy.

Reference player decks: the two official decks "ละลายเกาะ" and "หลุมพลาง"; the opening duel uses its fixed Follow You deck.

| Duel | Enemy | Bot level | Target (player win) | ละลายเกาะ | หลุมพลาง | Fixed deck | Avg turns |
|---|---|---|---|---|---|---|---|
| opening-godwa | GOD WA | hard | 55–70% | – | – | 69% | 33.9 |
| pk | PK | normal | 65–80% | 83% | 55% | – | 27.4 |
| guideten | Guide ten | hard | 50–65% | 79% | 62% | – | 24.9 |
| lalaping | LALAPING | hard | 50–65% | 79% | 69% | – | 31.3 |
| bobo | BOBO | hard | 50–65% | 78% | 52% | – | 25.4 |
| asuna | ASUNA | hard | 45–60% | 67% | 61% | – | 25.6 |

## Decks (card names)

**GOD WA** (hard): Thief ×9, Rogue ×3, Assassin ×3, ลูกไฟเริ่มต้น ×2, น้ำบำบัด ×2, โล่มนตร์ ×2, พลังผนึก ×1, จั่วปริศนา ×1, เรียกคืนจากสุสาน ×1, ลมพัดสลับ ×1, พายุหยุดนิ่ง ×1, พิษร้ายค่อยๆกัด ×1, ปัดป้องมนตร์ ×1, หลุมพราง ×2, กระจกสะท้อน ×2, ประตูลับหลังบ้าน ×1, โซ่พันธนาการ ×1, ขัดขวางการเติบโต ×1, ระเบิดเวลา ×1, ม่านหมอกพิษ ×1, ปลุกผู้พิทักษ์ ×1, พัดกลับบ้าน ×1, เสียงเพรียกจากสุสาน ×1

**PK** (normal): Merchant ×9, Healer ×3, Blacksmith ×3, ลูกไฟเริ่มต้น ×2, น้ำบำบัด ×2, โล่มนตร์ ×2, พลังผนึก ×1, จั่วปริศนา ×1, เรียกคืนจากสุสาน ×1, ลมพัดสลับ ×1, พายุหยุดนิ่ง ×1, พิษร้ายค่อยๆกัด ×1, ปัดป้องมนตร์ ×1, หลุมพราง ×2, กระจกสะท้อน ×2, ประตูลับหลังบ้าน ×1, โซ่พันธนาการ ×1, ขัดขวางการเติบโต ×1, ระเบิดเวลา ×1, ม่านหมอกพิษ ×1, ปลุกผู้พิทักษ์ ×1, พัดกลับบ้าน ×1, เสียงเพรียกจากสุสาน ×1

**Guide ten** (hard): GUIDETEN ×3, Fighter ×9, Warrior ×3, ลมพัดสลับ ×3, พัดกลับบ้าน ×3, ลูกไฟเริ่มต้น ×3, น้ำบำบัด ×2, โล่มนตร์ ×2, หลุมพราง ×2, กระจกสะท้อน ×2, ประตูลับหลังบ้าน ×2, พลังผนึก ×2, โซ่พันธนาการ ×2, จั่วปริศนา ×1, ขัดขวางการเติบโต ×1

**LALAPING** (hard): Priest ×3, Cleric ×3, Acolyte ×3, Mage ×3, Storm Priest ×3, ลมพัดสลับ ×3, พัดกลับบ้าน ×3, ลูกไฟเริ่มต้น ×3, น้ำบำบัด ×2, โล่มนตร์ ×2, หลุมพราง ×2, กระจกสะท้อน ×2, ประตูลับหลังบ้าน ×2, พลังผนึก ×2, โซ่พันธนาการ ×2, จั่วปริศนา ×1, ขัดขวางการเติบโต ×1

**BOBO** (hard): Swordsman ×3, Swordswoman ×6, Spearwoman ×3, Paladin ×3, ลมพัดสลับ ×3, พัดกลับบ้าน ×3, ลูกไฟเริ่มต้น ×3, น้ำบำบัด ×2, โล่มนตร์ ×2, หลุมพราง ×2, กระจกสะท้อน ×2, ประตูลับหลังบ้าน ×2, พลังผนึก ×2, โซ่พันธนาการ ×2, จั่วปริศนา ×1, ขัดขวางการเติบโต ×1

**ASUNA** (hard): Healer Priestess ×3, Cleric ×3, Mage ×3, Alchemist ×3, Druid ×3, ลมพัดสลับ ×3, พัดกลับบ้าน ×3, ลูกไฟเริ่มต้น ×3, น้ำบำบัด ×2, โล่มนตร์ ×2, หลุมพราง ×2, กระจกสะท้อน ×2, ประตูลับหลังบ้าน ×2, พลังผนึก ×2, โซ่พันธนาการ ×2, จั่วปริศนา ×1, ขัดขวางการเติบโต ×1

## Notes for the owner

- Levers used: bot level (PK normal; Guide ten / LALAPING / BOBO / ASUNA hard) and the spell/trap package (the Swap spell and the bounce trap from the official decks, plus basic spells and traps). Card stats were not touched.
- Still above target against the "ละลายเกาะ" deck for Guide ten, LALAPING and BOBO (about 78–79%). The remaining lever is giving enemies Evolution/Fusion forms, which only some characters have (e.g. 1GOKU-040, LALAPING-040/070), or raising their stats. Say if you want either.
- ASUNA keeps her glass-cannon card (50 ATK / 1 DEF); her deck is the weakest part of this table and is placeholder.
- Decks, dialogue and numbers are placeholders until you approve them.
