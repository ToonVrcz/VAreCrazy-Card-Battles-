-- Fusion for every pair (owner 2026-12-03): any two Lv15 characters of different chains may fuse.
-- Pairs ticked in the CMS keep their own bonus; every other pair uses this standard bonus (default = the old fusion_stack_stats proposal HP+20 ATK+10).
INSERT INTO game_rules(key,label,value,status,note) VALUES
 ('fusion_any_pair','Fusion ได้ทุกคู่ (โบนัสมาตรฐานของคู่ที่ไม่ได้ติ๊ก)','{"enabled":true,"hp":20,"atk":10,"def":0}','proposed',
  'ตัวละคร Lv.15 สองตัวที่ต่างสายกันฟิวชันกันได้ทุกคู่ คู่ที่ติ๊กไว้ในการ์ดใช้โบนัสของตัวเอง คู่อื่นใช้ค่านี้ ปิดได้ด้วย enabled=false (จะกลับไปฟิวชันได้เฉพาะคู่ที่ติ๊ก)')
ON CONFLICT DO NOTHING;
-- Ticked pairs whose bonus was left at 0/0/0 (undecided) get a bonus fitted to the two cards (owner 2026-12-03: "เหมาะสมกับการ์ดแต่ละใบ").
-- Combined stat estimate = higher stat + half of the lower stat (fusion = 100% + 50%). Weak combined stat -> bigger bonus.
--   HP : <120 -> 25, <135 -> 20, else 15      ATK: <30 -> 10, <38 -> 7, <48 -> 5, else 3      DEF: <10 -> 4, <16 -> 2, else 0
-- Pairs with any non-zero bonus (owner-set) are untouched. Symmetric, so both directions of a pair get the same values.
UPDATE card_fusion_partners p SET
  hp_bonus  = CASE WHEN x.chp < 120 THEN 25 WHEN x.chp < 135 THEN 20 ELSE 15 END,
  atk_bonus = CASE WHEN x.catk < 30 THEN 10 WHEN x.catk < 38 THEN 7 WHEN x.catk < 48 THEN 5 ELSE 3 END,
  def_bonus = CASE WHEN x.cdef < 10 THEN 4 WHEN x.cdef < 16 THEN 2 ELSE 0 END
FROM (
  SELECT p2.card_id, p2.partner_chain_id,
    GREATEST(a.hp, b.hp) + LEAST(a.hp, b.hp) / 2.0 AS chp,
    GREATEST(a.atk, b.atk) + LEAST(a.atk, b.atk) / 2.0 AS catk,
    GREATEST(a.def, b.def) + LEAST(a.def, b.def) / 2.0 AS cdef
  FROM card_fusion_partners p2
  JOIN cards a ON a.id = p2.card_id
  JOIN LATERAL (SELECT hp, atk, def FROM cards WHERE chain_id = p2.partner_chain_id AND level = 15 ORDER BY created_at LIMIT 1) b ON true
) x
WHERE p.card_id = x.card_id AND p.partner_chain_id = x.partner_chain_id
  AND p.hp_bonus = 0 AND p.atk_bonus = 0 AND p.def_bonus = 0;
