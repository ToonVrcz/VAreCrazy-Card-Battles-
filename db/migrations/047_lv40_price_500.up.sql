-- Lv.40 card price back to 500 points (owner 2026-12-02: the 500-point welcome gift buys one Lv.40 card). Reverts 046. Guarded: no-op on an empty database.
DO $mig$ BEGIN
  IF EXISTS (SELECT 1 FROM shop_prices WHERE level = 40 AND currency = 'points') THEN
    UPDATE shop_prices SET price = 500 WHERE level = 40 AND currency = 'points';
  END IF;
END $mig$;
