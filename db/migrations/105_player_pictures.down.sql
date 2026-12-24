DELETE FROM avatars WHERE owner_player_id IS NOT NULL;
DROP INDEX IF EXISTS avatars_owner_uq;
ALTER TABLE avatars DROP COLUMN IF EXISTS owner_player_id, DROP COLUMN IF EXISTS changed_day, DROP COLUMN IF EXISTS changes;
