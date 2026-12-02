-- Avatars for Lv.15 characters added after migration 034 (POINT, ASUNA, SKYRA, ...). Idempotent; no-op on an empty database.
INSERT INTO avatars(label, card_id, sort_order)
SELECT c.name, c.character_id, (SELECT COALESCE(max(sort_order),0) FROM avatars) + (row_number() OVER (ORDER BY c.character_id))::int
FROM cards c WHERE c.card_type='character' AND c.level=15 AND c.status='published' AND c.media_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM avatars a WHERE a.card_id=c.character_id);
