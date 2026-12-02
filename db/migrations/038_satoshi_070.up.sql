-- Add SATOSHI-070 "Arch Sage" (Lv.70, evolves from SATOSHI-040). Idempotent. Image: assets/cards/SATOSHI-070.jpg
INSERT INTO taxonomy_values(taxonomy_key,key,name) SELECT 'class','Arch Sage','Arch Sage' WHERE EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') AND EXISTS (SELECT 1 FROM taxonomies WHERE key='class') ON CONFLICT DO NOTHING;
INSERT INTO media_assets(storage_path,mime,render_mode) SELECT 'assets/cards/SATOSHI-070.jpg','image/jpeg','art_only' WHERE EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO cards(character_id,name,card_type,level,chain_id,evolves_from,hp,atk,def,has_combo,summon_cost,flavor_text,element_id,class_id,media_id,status,atk_icon)
SELECT 'SATOSHI-070','Arch Sage','character',70,p.chain_id,p.id,280,90,5,false,'{}'::jsonb,
 'ปัญญาในคัมภีร์ส่องทางให้ทุกชีวิต แม้ในค่ำคืนที่มืดที่สุด',p.element_id,
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='class' AND key='Arch Sage'),
 (SELECT id FROM media_assets WHERE storage_path='assets/cards/SATOSHI-070.jpg'),'published','halo'
FROM cards p WHERE p.character_id='SATOSHI-040'
ON CONFLICT (character_id) DO NOTHING;
INSERT INTO card_effects(card_id,sort_order,"trigger",target_text,action_text,duration,use_limit,description)
SELECT c.id,0,'turn_end','ตัวละครฝ่ายเรา 1 ใบ','ฟื้น HP 15','instant','once_per_turn','จบเทิร์น ฟื้น HP 15 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)'
FROM cards c WHERE c.character_id='SATOSHI-070' AND NOT EXISTS (SELECT 1 FROM card_effects e WHERE e.card_id=c.id);
INSERT INTO card_effects(card_id,sort_order,"trigger",target_text,action_text,duration,use_limit,description)
SELECT c.id,1,'on_destroyed','ตัวละครฝ่ายเรา 1 ใบ','ฟื้น HP 40','instant','none','เมื่อถูกทำลาย ฟื้น HP 40 ให้ตัวละครฝ่ายเรา 1 ใบ'
FROM cards c WHERE c.character_id='SATOSHI-070' AND (SELECT count(*) FROM card_effects e WHERE e.card_id=c.id)=1;
