-- Owner 2026-12-23: counts draws in a row below rare (a rare+ is guaranteed at the 10th).
ALTER TABLE players ADD COLUMN IF NOT EXISTS draw_rare_pity int NOT NULL DEFAULT 0;
