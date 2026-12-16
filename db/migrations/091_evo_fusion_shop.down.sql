UPDATE cards SET shop_price_points = NULL WHERE card_type IN ('evolution','fusion') AND support IS NULL;
UPDATE cards SET in_draw=false, draw_tier='common' WHERE support IS NULL AND card_type IN ('spell','trap');
-- official decks are not restored (see 088/090 for the previous lists)
