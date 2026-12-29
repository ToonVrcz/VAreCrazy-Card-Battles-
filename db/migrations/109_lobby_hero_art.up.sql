-- Owner 2026-12-29: the portrait lobby hero becomes the tall arena art shipped with the web app.
-- Does nothing on a database where the Admin never set the slot.
INSERT INTO media_assets (id, storage_path, mime, width, height, render_mode)
SELECT '0c1090a1-0000-4000-8000-000000000109', 'assets/lobby/pv-hero-arena-full.webp', 'image/webp', 1024, 1536, 'art_only'
WHERE EXISTS (SELECT 1 FROM site_images WHERE slot = 'lobby_hero')
ON CONFLICT DO NOTHING;

UPDATE site_images SET media_id = '0c1090a1-0000-4000-8000-000000000109', active = true, updated_at = now()
WHERE slot = 'lobby_hero' AND EXISTS (SELECT 1 FROM media_assets WHERE id = '0c1090a1-0000-4000-8000-000000000109');
