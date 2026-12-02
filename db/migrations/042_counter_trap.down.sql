DELETE FROM cards WHERE character_id='TRP-036';
DELETE FROM media_assets WHERE storage_path='assets/cards/TRP-036.jpg' AND NOT EXISTS (SELECT 1 FROM cards WHERE media_id=media_assets.id);
