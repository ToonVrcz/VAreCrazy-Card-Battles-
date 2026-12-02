-- Counter-trap (TRP-036): answers an enemy trap and cancels it. Field-level (no linked character), purchase-only, 300 Point.
DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;
INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/TRP-036.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;
INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id) VALUES ('TRP-036','กับดักสวนกลับ','trap','เมื่อคู่ต่อสู้เปิดใช้กับดัก: ยกเลิกผลของกับดักนั้น (กับดักทั้งสองใบลงสุสาน)',300,'published','{"kind": "trap", "link": "", "ops": [{"op": "negate_trap"}], "trigger": "enemy_trap"}'::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/TRP-036.jpg')) ON CONFLICT (character_id) DO NOTHING;
END $mig$;
