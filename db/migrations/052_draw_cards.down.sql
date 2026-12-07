DELETE FROM player_cards WHERE card_id IN (SELECT character_id FROM cards WHERE in_draw);
DELETE FROM cards WHERE in_draw;
DELETE FROM media_assets WHERE (storage_path ~ '^assets/cards/(SPL-0(5[2-9]|6[0-9]|7[01])|TRP-0(3[7-9]|4[0-9]|5[0-6]))\.jpg$') AND NOT EXISTS (SELECT 1 FROM cards WHERE media_id=media_assets.id);
DELETE FROM game_rules WHERE key='draw_price';
ALTER TABLE cards DROP COLUMN IF EXISTS in_draw;
