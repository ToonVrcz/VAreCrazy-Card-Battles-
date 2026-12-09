-- Owner 2026-12-09 (revises 064): board-element cards (20) and rare cards (5) are on SALE in the shop again at their original prices (700 / 1000 Point) AND stay in the random draw (6% / 2%, hidden from players; pity = a board card every 30 draws).
-- They keep in_draw=true + draw_tier; the shop query only needs shop_price_points.
UPDATE cards SET shop_price_points=700 WHERE draw_tier='board' AND shop_price_points IS NULL;
UPDATE cards SET shop_price_points=1000 WHERE draw_tier='rare' AND shop_price_points IS NULL;
UPDATE players SET draw_pity=0;
