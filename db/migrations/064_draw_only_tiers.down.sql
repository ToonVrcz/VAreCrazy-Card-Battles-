-- Restore shop prices (board 700, rare 1000) and take them out of the draw.
UPDATE cards SET shop_price_points=700, in_draw=false WHERE draw_tier='board';
UPDATE cards SET shop_price_points=1000, in_draw=false WHERE draw_tier='rare';
ALTER TABLE cards DROP COLUMN IF EXISTS draw_tier;
