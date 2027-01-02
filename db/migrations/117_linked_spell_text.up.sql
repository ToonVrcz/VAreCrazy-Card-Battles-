-- Linked spells can only target their linked character: name it in the card text.
CREATE TABLE cards_backup117 AS SELECT id, character_id, rules_text FROM cards WHERE character_id IN ('SPL-012','SPL-015','SPL-027','SPL-029','SPL-030','SPL-034','SPL-073','SPL-076','SPL-077','SPL-093','SPL-106','SPL-109');
ALTER TABLE cards_backup117 ENABLE ROW LEVEL SECURITY;
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'BABY') WHERE character_id = 'SPL-012';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'CHAEM') WHERE character_id = 'SPL-015';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'PK') WHERE character_id = 'SPL-027';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'SATOSHI') WHERE character_id = 'SPL-029';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'SKYMOON') WHERE character_id = 'SPL-030';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'THOMAS') WHERE character_id = 'SPL-034';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'Melody') WHERE character_id = 'SPL-073';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'Wolf Cub') WHERE character_id = 'SPL-076';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'Relic Keeper') WHERE character_id = 'SPL-077';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'Crystal Warden') WHERE character_id = 'SPL-093';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'Lamp Nurse') WHERE character_id = 'SPL-106';
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเรา 1 ตัว', 'Rain Courier') WHERE character_id = 'SPL-109';
