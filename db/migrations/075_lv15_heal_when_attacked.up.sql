-- Owner 2026-12-10: LALAPING-015 / SMILE-015 turn-end heal now only happens when one of our characters was attacked during the opponent's turn
-- (any own character may receive the heal). Only the exact original row is changed, so an effect edited in Admin since is left alone.
UPDATE card_effects SET
  condition_text = 'ตัวละครฝ่ายเราถูกโจมตีในเทิร์นของคู่ต่อสู้',
  description = 'เมื่อจบเทิร์นของคุณ ถ้าตัวละครฝ่ายเราถูกโจมตีในเทิร์นของคู่ต่อสู้ ฟื้นฟู HP 10 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)'
WHERE trigger = 'turn_end' AND action_text = 'ฟื้น HP 10' AND target_text = 'ตัวละครฝ่ายเรา 1 ใบ' AND use_limit = 'once_per_turn' AND condition_text IS NULL
  AND card_id IN (SELECT id FROM cards WHERE character_id IN ('LALAPING-015','SMILE-015'));
