-- Player profile pictures (owner 2026-12-24). A player's own upload is one private row in `avatars` (owner_player_id set), so every place that
-- already shows an avatar shows it too, and the Admin avatar page can delete it. Also adds the Lv.15 characters released after migration 034.
ALTER TABLE avatars ADD COLUMN owner_player_id uuid REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE avatars ADD COLUMN changed_day date;
ALTER TABLE avatars ADD COLUMN changes int NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX avatars_owner_uq ON avatars(owner_player_id) WHERE owner_player_id IS NOT NULL;

INSERT INTO avatars(label, card_id, sort_order)
SELECT c.name, c.character_id, (SELECT COALESCE(max(sort_order),0) FROM avatars) + (row_number() OVER (ORDER BY c.character_id))::int
FROM cards c WHERE c.card_type='character' AND c.level=15 AND c.status='published' AND c.media_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM avatars a WHERE a.card_id=c.character_id);
