INSERT INTO card_effects(card_id, sort_order, trigger, target_text, action_text, duration, use_limit, description)
SELECT c.id, 0, 'turn_end', 'ตัวละครฝ่ายเรา 1 ใบ', 'ฟื้น HP 10', 'instant', 'once_per_turn', 'จบเทิร์น ฟื้น HP 10 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)'
FROM cards c WHERE c.character_id IN ('LALAPING-015','SMILE-015')
  AND NOT EXISTS (SELECT 1 FROM card_effects e WHERE e.card_id = c.id AND e.trigger = 'turn_end');
