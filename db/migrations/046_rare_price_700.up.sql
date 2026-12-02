-- Rare (Lv.40) card price 500 -> 700 points (owner decision 2026-12-02). Guarded: no-op on an empty database.
DO $mig$ BEGIN
  IF EXISTS (SELECT 1 FROM shop_prices WHERE level = 40 AND currency = 'points') THEN
    UPDATE shop_prices SET price = 700 WHERE level = 40 AND currency = 'points';
  END IF;
END $mig$;
