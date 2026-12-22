-- Revert 099: SPL-018 text back to the 056 wording.
UPDATE cards SET rules_text='ต้องมี FOLLOW-YOU Lv.15 ในสนาม: ตัวละครฝ่ายเราตัวอื่น 1 ตัว ATK ขึ้นเป็นอย่างน้อย 30 จนจบเทิร์นนี้ และ ตัวละครฝ่ายเราตัวอื่น 1 ตัว DEF ขึ้นเป็นอย่างน้อย 14 จนจบเทิร์นนี้' WHERE character_id='SPL-018';
