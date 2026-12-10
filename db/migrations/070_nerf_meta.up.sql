-- Meta nerf (owner 2026-12-10): HP and ATK are NOT changed. Only DEF of five strong Lv15 characters, the dark board bonus, and the swap spell condition.
UPDATE cards SET def=8 WHERE character_id='POINT-015' AND def=11;
UPDATE cards SET def=9 WHERE character_id='GOD-WA-015' AND def=11;
UPDATE cards SET def=15 WHERE character_id='LALAPING-015' AND def=17;
UPDATE cards SET def=1 WHERE character_id='DNMAN-015' AND def=3;
UPDATE cards SET def=1 WHERE character_id='PIKACHU-015' AND def=2;
-- Dark board (SPL-043 spell, TRP-032 trap): +10/+5 -> +5/+3 (light penalty follows the same numbers)
UPDATE cards SET support = jsonb_set(jsonb_set(support, '{ops,0,amount}', '5'), '{ops,0,def}', '3'),
  rules_text = replace(rules_text, 'ATK +10, DEF +5; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −10, DEF −5', 'ATK +5, DEF +3; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −5, DEF −3')
 WHERE character_id IN ('SPL-043','TRP-032') AND (support->'ops'->0->>'amount')::int = 10;
-- Swap spell SPL-007: the opponent's unit must not be a higher level than yours (engine enforces it; text shows it)
UPDATE cards SET rules_text = rules_text || E'\nเงื่อนไข: ตัวละครฝ่ายตรงข้ามต้องมีเลเวลไม่สูงกว่าตัวของฝ่ายเรา'
 WHERE character_id='SPL-007' AND rules_text NOT LIKE '%เลเวลไม่สูงกว่า%';
