-- Free daily draw (owner 2026-12-20): one free single draw per Asia/Bangkok day. free_draw_day = date of the last free draw.
ALTER TABLE players ADD COLUMN IF NOT EXISTS free_draw_day date;
