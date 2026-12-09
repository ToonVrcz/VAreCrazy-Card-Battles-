-- Owner 2026-12-09 (revises 064): board-element cards (700 Point) and rare cards (1000 Point) have real art and go back on SALE in the shop at their original prices.
-- The random draw keeps only the generic placeholder-art cards (SPL-052..071, TRP-037..056). draw_tier is no longer used and is dropped.
UPDATE cards SET shop_price_points=700, in_draw=false WHERE draw_tier='board';
UPDATE cards SET shop_price_points=1000, in_draw=false WHERE draw_tier='rare';
ALTER TABLE cards DROP COLUMN IF EXISTS draw_tier;
UPDATE players SET draw_pity=0;
