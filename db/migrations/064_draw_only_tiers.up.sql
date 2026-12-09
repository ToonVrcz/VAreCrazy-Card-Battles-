-- Owner 2026-12-09: board-element cards and rare cards are DRAW-ONLY (not sold in the shop).
-- cards.draw_tier = 'common' | 'board' | 'rare' (only meaningful when in_draw). Board = support ops contain board_element; rare = the other generic field-level support cards (no linked character, not Signature).
ALTER TABLE cards ADD COLUMN IF NOT EXISTS draw_tier text NOT NULL DEFAULT 'common' CHECK (draw_tier IN ('common','board','rare'));
UPDATE cards SET draw_tier='board', in_draw=true, shop_price_points=NULL
 WHERE card_type IN ('spell','trap') AND status='published' AND support IS NOT NULL AND NOT in_draw AND COALESCE(support->>'link','')=''
   AND shop_price_points IN (700,1000) AND EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(support->'ops','[]'::jsonb)) o WHERE o->>'op'='board_element');
UPDATE cards SET draw_tier='rare', in_draw=true, shop_price_points=NULL
 WHERE card_type IN ('spell','trap') AND status='published' AND support IS NOT NULL AND NOT in_draw AND COALESCE(support->>'link','')=''
   AND shop_price_points IN (700,1000);
