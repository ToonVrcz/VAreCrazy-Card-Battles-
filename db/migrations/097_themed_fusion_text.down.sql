UPDATE cards SET rules_text='ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ Follow You + Copter): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 30% + โบนัสคู่)' WHERE character_id='FUS-002';
UPDATE card_effects SET description='ใช้ได้กับตัวละครทุกคู่ที่ติ๊กเป็นคู่ Fusion กัน ไม่มีโบนัสเพิ่มจากการ์ดนี้' WHERE card_id=(SELECT id FROM cards WHERE character_id='FUS-002');
UPDATE cards SET rules_text='ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ Wolf Cub + Moonfang): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 30% + โบนัสคู่)' WHERE character_id='FUS-003';
UPDATE card_effects SET description='ใช้ได้กับตัวละครทุกคู่ที่ติ๊กเป็นคู่ Fusion กัน ไม่มีโบนัสเพิ่มจากการ์ดนี้' WHERE card_id=(SELECT id FROM cards WHERE character_id='FUS-003');
UPDATE cards SET rules_text='ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ Alpha Mother + Alpha Hound): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 30% + โบนัสคู่)' WHERE character_id='FUS-004';
UPDATE card_effects SET description='ใช้ได้กับตัวละครทุกคู่ที่ติ๊กเป็นคู่ Fusion กัน ไม่มีโบนัสเพิ่มจากการ์ดนี้' WHERE card_id=(SELECT id FROM cards WHERE character_id='FUS-004');
UPDATE cards SET rules_text='ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ Forest Seeker + Relic Keeper): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 30% + โบนัสคู่)' WHERE character_id='FUS-005';
UPDATE card_effects SET description='ใช้ได้กับตัวละครทุกคู่ที่ติ๊กเป็นคู่ Fusion กัน ไม่มีโบนัสเพิ่มจากการ์ดนี้' WHERE card_id=(SELECT id FROM cards WHERE character_id='FUS-005');
