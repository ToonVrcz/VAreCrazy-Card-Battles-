-- Owner 2026-12-10: (1) swap spell SPL-007 may take an enemy unit of ANY level (removes the condition text 070 added; the engine no longer enforces it). (2) Dark board (SPL-043 / TRP-032) back to +10 ATK / +5 DEF.
UPDATE cards SET rules_text = replace(rules_text, E'\nเงื่อนไข: ตัวละครฝ่ายตรงข้ามต้องมีเลเวลไม่สูงกว่าตัวของฝ่ายเรา', '') WHERE character_id='SPL-007';
UPDATE cards SET support = jsonb_set(jsonb_set(support, '{ops,0,amount}', '10'), '{ops,0,def}', '5'),
  rules_text = replace(rules_text, 'ATK +5, DEF +3; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −5, DEF −3', 'ATK +10, DEF +5; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −10, DEF −5')
 WHERE character_id IN ('SPL-043','TRP-032') AND (support->'ops'->0->>'amount')::int = 5;
