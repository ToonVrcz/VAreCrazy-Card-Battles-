-- Shop prices (owner 2026-12-02): Board Element cards 700 Point, other field-level "rare" Spell/Trap cards 1000 Point.
-- Same classification as KIND() in public/play.html: support.link = Signature (unchanged), ops contain board_element = elem, any other support = rare.
-- Guarded: no-op on an empty database.
DO $mig$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM cards WHERE card_type IN ('spell','trap') AND support IS NOT NULL) THEN RETURN; END IF;
  UPDATE cards SET shop_price_points = 700
   WHERE card_type IN ('spell','trap') AND support IS NOT NULL AND COALESCE(support->>'link','') = ''
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(support->'ops','[]'::jsonb)) o WHERE o->>'op' = 'board_element');
  UPDATE cards SET shop_price_points = 1000
   WHERE card_type IN ('spell','trap') AND support IS NOT NULL AND COALESCE(support->>'link','') = ''
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(support->'ops','[]'::jsonb)) o WHERE o->>'op' = 'board_element');
END $mig$;
