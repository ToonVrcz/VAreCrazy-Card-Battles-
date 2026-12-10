-- Four more counter-traps (owner approved 2026-12-10). Same trigger as TRP-036 (enemy_trap + negate_trap) plus a bonus applied after the cancel.
-- Purchase-only (not in the random draw), placeholder art = TRP-036's art (replace in the CMS).
DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='TRP-036') THEN RETURN; END IF;
INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id)
SELECT v.id, v.name, 'trap', v.txt, v.price, 'published', v.sup::jsonb, (SELECT media_id FROM cards WHERE character_id='TRP-036')
FROM (VALUES
 ('TRP-057','สวนกลับ: ขโมยจังหวะ','เมื่อฝ่ายตรงข้ามเปิดใช้กับดัก: ยกเลิกผลของกับดักนั้น แล้วจั่วการ์ด 1 ใบ (กับดักทั้งสองใบถูกส่งลงสุสาน)',300,'{"kind":"trap","link":"","trigger":"enemy_trap","ops":[{"op":"negate_trap"},{"op":"draw","amount":1}]}'),
 ('TRP-058','สวนกลับ: โล่ฟื้นฟู','เมื่อฝ่ายตรงข้ามเปิดใช้กับดัก: ยกเลิกผลของกับดักนั้น แล้วฟื้น LP 15 (กับดักทั้งสองใบถูกส่งลงสุสาน)',300,'{"kind":"trap","link":"","trigger":"enemy_trap","ops":[{"op":"negate_trap"},{"op":"heal_lp","amount":15}]}'),
 ('TRP-059','สวนกลับ: ตอบแทน','เมื่อฝ่ายตรงข้ามเปิดใช้กับดัก: ยกเลิกผลของกับดักนั้น แล้วฝ่ายตรงข้ามเสีย LP 15 (กับดักทั้งสองใบถูกส่งลงสุสาน)',400,'{"kind":"trap","link":"","trigger":"enemy_trap","ops":[{"op":"negate_trap"},{"op":"damage_lp","amount":15}]}'),
 ('TRP-060','สวนกลับ: ล้างบาง','เมื่อฝ่ายตรงข้ามเปิดใช้กับดัก: ยกเลิกผลของกับดักนั้น แล้วทำลายกับดักที่คว่ำอยู่ของฝ่ายตรงข้าม 1 ใบ (ใบซ้ายสุด) (กับดักทั้งสองใบถูกส่งลงสุสาน)',500,'{"kind":"trap","link":"","trigger":"enemy_trap","ops":[{"op":"negate_trap"},{"op":"wipe_trap"}]}')
) AS v(id,name,txt,price,sup)
ON CONFLICT (character_id) DO NOTHING;
END $mig$;
