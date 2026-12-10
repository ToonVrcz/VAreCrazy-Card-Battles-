UPDATE cards SET def=11 WHERE character_id='POINT-015' AND def=8;
UPDATE cards SET def=11 WHERE character_id='GOD-WA-015' AND def=9;
UPDATE cards SET def=17 WHERE character_id='LALAPING-015' AND def=15;
UPDATE cards SET def=3 WHERE character_id='DNMAN-015' AND def=1;
UPDATE cards SET def=2 WHERE character_id='PIKACHU-015' AND def=1;
UPDATE cards SET support = jsonb_set(jsonb_set(support, '{ops,0,amount}', '10'), '{ops,0,def}', '5'),
  rules_text = replace(rules_text, 'ATK +5, DEF +3; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −5, DEF −3', 'ATK +10, DEF +5; ตัวละครที่ธาตุ แสง แพ้ธาตุนี้: ATK −10, DEF −5')
 WHERE character_id IN ('SPL-043','TRP-032') AND (support->'ops'->0->>'amount')::int = 5;
UPDATE cards SET rules_text = replace(rules_text, E'\nเงื่อนไข: ตัวละครฝ่ายตรงข้ามต้องมีเลเวลไม่สูงกว่าตัวของฝ่ายเรา', '') WHERE character_id='SPL-007';
