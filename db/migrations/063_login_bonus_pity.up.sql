-- UX/economy round (owner 2026-12-09): 7-day login bonus + draw pity counter.
-- login_streak = days already claimed in the current 7-day cycle (0..7), login_day = Asia/Bangkok date of the last claim.
-- draw_pity = random draws since the last NEW card (a card the player did not own); at 29 the next draw is guaranteed new.
ALTER TABLE players ADD COLUMN IF NOT EXISTS login_streak int NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS login_day date;
ALTER TABLE players ADD COLUMN IF NOT EXISTS draw_pity int NOT NULL DEFAULT 0;
