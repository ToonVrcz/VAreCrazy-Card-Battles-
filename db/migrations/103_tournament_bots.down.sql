DELETE FROM players WHERE is_bot;
ALTER TABLE tournament_entries DROP COLUMN bot_level;
ALTER TABLE players DROP COLUMN is_bot;
