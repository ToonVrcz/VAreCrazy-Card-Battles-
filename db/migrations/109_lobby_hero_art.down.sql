-- Back to the picture that was in the slot before (uploaded 2026-12-01).
UPDATE site_images SET media_id = 'ffa79b00-98e9-4038-a65e-c43cf83ed9ff', updated_at = now()
WHERE slot = 'lobby_hero' AND media_id = '0c1090a1-0000-4000-8000-000000000109'
  AND EXISTS (SELECT 1 FROM media_assets WHERE id = 'ffa79b00-98e9-4038-a65e-c43cf83ed9ff');
DELETE FROM media_assets WHERE id = '0c1090a1-0000-4000-8000-000000000109'
  AND NOT EXISTS (SELECT 1 FROM site_images WHERE media_id = '0c1090a1-0000-4000-8000-000000000109');
