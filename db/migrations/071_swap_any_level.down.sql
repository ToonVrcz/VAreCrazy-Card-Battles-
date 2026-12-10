UPDATE cards SET rules_text = rules_text || E'\nเงื่อนไข: ตัวละครฝ่ายตรงข้ามต้องมีเลเวลไม่สูงกว่าตัวของฝ่ายเรา' WHERE character_id='SPL-007' AND rules_text NOT LIKE '%เลเวลไม่สูงกว่า%';
UPDATE cards SET support = jsonb_set(jsonb_set(support, '{ops,0,amount}', '5'), '{ops,0,def}', '3'),
  rules_text = replace(rules_text, 'ATK +10, DEF +5; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −10, DEF −5', 'ATK +5, DEF +3; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −5, DEF −3')
 WHERE character_id IN ('SPL-043','TRP-032') AND (support->'ops'->0->>'amount')::int = 10;
