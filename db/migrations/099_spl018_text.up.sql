-- Simpler wording for SPL-018 (owner 2026-12-22). DISPLAY TEXT ONLY: one chosen ally gets ATK 30 and DEF 14 (raise-to) until end of turn; engine unchanged.
UPDATE cards SET rules_text='ต้องมี FOLLOW-YOU Lv.15 ในสนาม: เลือกตัวละครฝ่ายเราตัวอื่น 1 ตัว ให้ ATK 30 และ DEF 14 จนจบเทิร์นนี้ (ถ้าค่าเดิมสูงกว่าอยู่แล้ว จะไม่ลดลง)' WHERE character_id='SPL-018';
