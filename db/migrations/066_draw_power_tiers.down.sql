ALTER TABLE cards DROP CONSTRAINT IF EXISTS cards_draw_tier_check;
UPDATE cards SET draw_tier='board' WHERE draw_tier='rare' AND in_draw AND EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(support->'ops','[]'::jsonb)) o WHERE o->>'op'='board_element');
UPDATE cards SET draw_tier='rare' WHERE character_id IN ('SPL-046','SPL-047','SPL-048','SPL-049','TRP-036');
UPDATE cards SET draw_tier='common' WHERE draw_tier IN ('uncommon','epic','legendary') AND character_id NOT IN ('SPL-046','SPL-047','SPL-049','TRP-036');
ALTER TABLE cards ADD CONSTRAINT cards_draw_tier_check CHECK (draw_tier IN ('common','board','rare'));
DELETE FROM game_rules WHERE key='draw_rates';
UPDATE players SET draw_pity=0;
