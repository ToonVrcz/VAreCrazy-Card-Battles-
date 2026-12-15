DROP INDEX IF EXISTS tournaments_kind_status;
ALTER TABLE tournaments DROP COLUMN IF EXISTS host_player_id;
ALTER TABLE tournaments DROP COLUMN IF EXISTS season;
ALTER TABLE tournaments DROP COLUMN IF EXISTS kind;
