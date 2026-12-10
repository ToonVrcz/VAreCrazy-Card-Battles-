UPDATE card_effects SET condition_text = NULL,
  description = 'เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 10 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)'
WHERE trigger = 'turn_end' AND action_text = 'ฟื้น HP 10' AND condition_text = 'ตัวละครฝ่ายเราถูกโจมตีในเทิร์นของคู่ต่อสู้'
  AND card_id IN (SELECT id FROM cards WHERE character_id IN ('LALAPING-015','SMILE-015'));
