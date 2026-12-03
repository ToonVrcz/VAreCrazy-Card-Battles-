-- Owner 2026-12-04: LALAPING-015 and SMILE-015 must not heal at the end of every turn (HP kept climbing back to full).
-- Removes only the exact turn_end heal-10 row, so an effect edited in Admin since is left alone. Signature spells/traps are not touched.
DELETE FROM card_effects
WHERE trigger = 'turn_end' AND action_text = 'ฟื้น HP 10' AND target_text = 'ตัวละครฝ่ายเรา 1 ใบ' AND use_limit = 'once_per_turn'
  AND card_id IN (SELECT id FROM cards WHERE character_id IN ('LALAPING-015','SMILE-015'));
