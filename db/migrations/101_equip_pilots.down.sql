DELETE FROM player_cards WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('SPL-088','SPL-089','SPL-090','SPL-091','SPL-092'));
DELETE FROM cards WHERE character_id IN ('SPL-088','SPL-089','SPL-090','SPL-091','SPL-092');
DELETE FROM media_assets WHERE storage_path IN ('assets/cards/SPL-088.jpg','assets/cards/SPL-089.jpg','assets/cards/SPL-090.jpg','assets/cards/SPL-091.jpg','assets/cards/SPL-092.jpg');
