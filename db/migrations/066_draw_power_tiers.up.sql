-- Owner 2026-12-10: rank every random-draw card by power (5 tiers); higher tier = rarer. Rates live in game_rules.draw_rates (percent, must sum to 100).
-- Tiers: common < uncommon < rare < epic < legendary. Old values: board -> rare; old rare + generic cards re-ranked below.
ALTER TABLE cards DROP CONSTRAINT IF EXISTS cards_draw_tier_check;
UPDATE cards SET draw_tier='rare' WHERE draw_tier='board';
UPDATE cards SET draw_tier='common' WHERE in_draw AND draw_tier NOT IN ('common','uncommon','rare','epic','legendary');
UPDATE cards SET draw_tier='legendary' WHERE character_id IN ('SPL-046','SPL-047','TRP-036');
UPDATE cards SET draw_tier='epic' WHERE character_id IN ('SPL-059','SPL-062','SPL-064','SPL-068','SPL-069','TRP-045','TRP-054','TRP-055');
UPDATE cards SET draw_tier='uncommon' WHERE character_id IN ('SPL-049','SPL-053','SPL-056','SPL-058','SPL-061','SPL-066','SPL-070','SPL-071','TRP-038','TRP-041','TRP-042','TRP-043','TRP-053','TRP-056');
UPDATE cards SET draw_tier='common' WHERE in_draw AND draw_tier='rare' AND character_id IN ('SPL-048');
ALTER TABLE cards ADD CONSTRAINT cards_draw_tier_check CHECK (draw_tier IN ('common','uncommon','rare','epic','legendary'));
INSERT INTO game_rules(key,label,value,status,note) VALUES ('draw_rates','โอกาสสุ่มการ์ดเวท/กับดักตามระดับ (%) รวมต้องได้ 100','{"common":58,"uncommon":24,"rare":12,"epic":4.5,"legendary":1.5}','proposed','ยิ่งระดับสูงยิ่งสุ่มได้ยาก: ธรรมดา 58 / ดี 24 / หายาก 12 (การ์ดกระดาน) / ยอดเยี่ยม 4.5 / ตำนาน 1.5. การันตี: ไม่ได้ยอดเยี่ยมขึ้นไปครบ 30 ครั้ง ใบถัดไปได้แน่นอน. ไม่แสดงเปอร์เซ็นต์ให้ผู้เล่น') ON CONFLICT DO NOTHING;
UPDATE players SET draw_pity=0;
