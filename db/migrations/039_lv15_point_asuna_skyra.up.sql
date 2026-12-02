-- 3 new Lv.15 characters: POINT-015, ASUNA-015, SKYRA-015 (+ games, gender, Story rows, Fusion pairs). Idempotent; no-op on an empty database.
-- Story rows are directional: chain `a` receives the modifiers while chain `b` is on its field (rows attach to a's Lv.15 card).
-- DEF follows the Lv15 rebalance tiers (ATK 30 -> 11, ATK 40/50 -> low).
DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;
INSERT INTO evolution_chains(key,name) VALUES ('point','POINT') ON CONFLICT (key) DO NOTHING;
INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('class','Voice Conjurer','Voice Conjurer') ON CONFLICT DO NOTHING;
INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ('assets/cards/POINT-015.jpg','image/jpeg','art_only') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO evolution_chains(key,name) VALUES ('asuna','ASUNA') ON CONFLICT (key) DO NOTHING;
INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('class','Healer Priestess','Healer Priestess') ON CONFLICT DO NOTHING;
INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ('assets/cards/ASUNA-015.jpg','image/jpeg','art_only') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO evolution_chains(key,name) VALUES ('skyra','Skyra') ON CONFLICT (key) DO NOTHING;
INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('class','Storm Mage','Storm Mage') ON CONFLICT DO NOTHING;
INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ('assets/cards/SKYRA-015.jpg','image/jpeg','art_only') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO cards(character_id,name,card_type,level,chain_id,hp,atk,def,has_combo,summon_cost,flavor_text,element_id,class_id,gender_id,media_id,status,atk_icon)
 VALUES ('POINT-015','Voice Conjurer','character',15,(SELECT id FROM evolution_chains WHERE key='point'),87,30,11,false,'{}'::jsonb,'เสียงที่งัวเงียที่สุด กลับปลุกเวทมนตร์ให้ตื่นได้ทั้งห้องสมุด',
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='element' AND key='dark'),(SELECT id FROM taxonomy_values WHERE taxonomy_key='class' AND key='Voice Conjurer'),
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='gender' AND key='female'),(SELECT id FROM media_assets WHERE storage_path='assets/cards/POINT-015.jpg'),'published','moon') ON CONFLICT (character_id) DO NOTHING;
INSERT INTO card_effects(card_id,sort_order,"trigger",target_text,action_text,duration,use_limit,description)
 SELECT c.id,0,'turn_start','ตัวเอง','ATK +5 ถาวร (สูงสุด +15)','permanent','none','เริ่มเทิร์น ATK +5 ถาวร (สูงสุด +15)' FROM cards c WHERE c.character_id='POINT-015' AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);
INSERT INTO cards(character_id,name,card_type,level,chain_id,hp,atk,def,has_combo,summon_cost,flavor_text,element_id,class_id,gender_id,media_id,status,atk_icon)
 VALUES ('ASUNA-015','Healer Priestess','character',15,(SELECT id FROM evolution_chains WHERE key='asuna'),50,50,1,false,'{}'::jsonb,'กลีบซากุระในคัมภีร์ร่วงทีไร แผลของเพื่อนก็หายทุกที',
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='element' AND key='holy'),(SELECT id FROM taxonomy_values WHERE taxonomy_key='class' AND key='Healer Priestess'),
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='gender' AND key='male'),(SELECT id FROM media_assets WHERE storage_path='assets/cards/ASUNA-015.jpg'),'published','sun') ON CONFLICT (character_id) DO NOTHING;
INSERT INTO card_effects(card_id,sort_order,"trigger",target_text,action_text,duration,use_limit,description)
 SELECT c.id,0,'on_summon','ตัวละครฝ่ายเรา 1 ใบ','ฟื้น HP 30','instant','once_per_game','เมื่อถูกเรียก ฟื้น HP 30 ให้ตัวละครฝ่ายเรา 1 ใบ' FROM cards c WHERE c.character_id='ASUNA-015' AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);
INSERT INTO cards(character_id,name,card_type,level,chain_id,hp,atk,def,has_combo,summon_cost,flavor_text,element_id,class_id,gender_id,media_id,status,atk_icon)
 VALUES ('SKYRA-015','Storm Mage','character',15,(SELECT id FROM evolution_chains WHERE key='skyra'),60,40,2,false,'{}'::jsonb,'เธอไม่ค่อยพูด แต่สายฟ้าพูดแทนทุกคำ',
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='element' AND key='lightning'),(SELECT id FROM taxonomy_values WHERE taxonomy_key='class' AND key='Storm Mage'),
 (SELECT id FROM taxonomy_values WHERE taxonomy_key='gender' AND key='female'),(SELECT id FROM media_assets WHERE storage_path='assets/cards/SKYRA-015.jpg'),'published','lightning') ON CONFLICT (character_id) DO NOTHING;
INSERT INTO card_effects(card_id,sort_order,"trigger",target_text,action_text,duration,use_limit,description)
 SELECT c.id,0,'on_summon','ตัวละครฝ่ายตรงข้าม 1 ใบ','HP −5','instant','once_per_game','เมื่อถูกเรียก ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 5' FROM cards c WHERE c.character_id='SKYRA-015' AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);
INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'เจ้าของกำหนด' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key IN ('goose-goose-duck','roblox','board-game') WHERE c.character_id='POINT-015' ON CONFLICT DO NOTHING;
INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'เจ้าของกำหนด' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key IN ('among-us','roblox','goose-goose-duck','ghost-story','board-game','rov') WHERE c.character_id='ASUNA-015' ON CONFLICT DO NOTHING;
INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'เจ้าของกำหนด' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key IN ('goose-goose-duck','board-game') WHERE c.character_id='SKYRA-015' ON CONFLICT DO NOTHING;
INSERT INTO card_story_links(card_id, partner_chain_id, name, stat, amount, modifiers, story_type)
SELECT c.id, pb.id, v.name, v.stat, v.amount, v.mods, v.stype FROM (VALUES
 ('point','1goku','เสียงเชียร์สายลุย','atk',10,'[{"stat": "atk", "amount": 10}, {"stat": "def", "amount": -5}]'::jsonb,'mixed'),
 ('point','asuna','บทเพลงปลอบประโลม','hp',10,'[{"stat": "hp", "amount": 10}, {"stat": "atk", "amount": -5}]'::jsonb,'mixed'),
 ('point','skyra','คลื่นเสียงพายุ','atk',5,'[{"stat": "atk", "amount": 5}, {"stat": "hp", "amount": -5}]'::jsonb,'mixed'),
 ('asuna','oufilling','เล่าเรื่องผี','hp',10,'[{"stat": "hp", "amount": 10}]'::jsonb,'positive'),
 ('asuna','linlada','คนแปลกหน้า','atk',-5,'[{"stat": "atk", "amount": -5}]'::jsonb,'negative'),
 ('skyra','dnman','ประลองสายฟ้า','def',-5,'[{"stat": "def", "amount": -5}]'::jsonb,'negative'),
 ('skyra','somyes','พายุเดียวกัน','hp',10,'[{"stat": "hp", "amount": 10}]'::jsonb,'positive')
) AS v(a,b,name,stat,amount,mods,stype)
JOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15
ON CONFLICT (card_id, partner_chain_id) DO NOTHING;
INSERT INTO card_fusion_partners(card_id, partner_chain_id, hp_bonus, atk_bonus, def_bonus)
SELECT c.id, pb.id, v.h, v.a2, v.d FROM (VALUES
 ('point','oufilling',25,5,0),
 ('oufilling','point',25,5,0),
 ('asuna','follow-you',20,5,0),
 ('follow-you','asuna',20,5,0),
 ('skyra','pkxcy',20,5,0),
 ('pkxcy','skyra',20,5,0)
) AS v(a,b,h,a2,d)
JOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15
ON CONFLICT (card_id, partner_chain_id) DO NOTHING;
INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/TRP-035.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id) VALUES ('TRP-035','เสียงสะท้อนหลอน','trap','เมื่อ POINT ถูกโจมตี: ATK ผู้โจมตี -10 จนจบการต่อสู้นั้น',300,'published','{"kind": "trap", "link": "point", "ops": [{"op": "buff", "who": "attacker", "stat": "atk", "amount": -10, "until": "battle"}], "trigger": "self_attacked"}'::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/TRP-035.jpg')) ON CONFLICT (character_id) DO NOTHING;
INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/SPL-050.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id) VALUES ('SPL-050','คัมภีร์ซากุระฟื้นฟู','spell','ต้องมี ASUNA Lv.15 ในสนาม: เลือกตัวละครฝั่งเรา 1 ตัว (รวม ASUNA) ฟื้น HP 20',300,'published','{"kind": "spell", "link": "asuna", "ops": [{"op": "heal", "who": "ally", "amount": 20}]}'::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/SPL-050.jpg')) ON CONFLICT (character_id) DO NOTHING;
INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/SPL-051.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id) VALUES ('SPL-051','สายฟ้าจู่โจม','spell','ต้องมี Skyra Lv.15 ในสนาม: ทำความเสียหาย 10 ใส่ตัวละครศัตรู 1 ตัว',300,'published','{"kind": "spell", "link": "skyra", "ops": [{"op": "damage", "who": "enemy", "amount": 10}]}'::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/SPL-051.jpg')) ON CONFLICT (character_id) DO NOTHING;
END $mig$;
