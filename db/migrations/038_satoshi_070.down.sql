DELETE FROM player_cards WHERE card_id='SATOSHI-070';
DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id='SATOSHI-070');
DELETE FROM cards WHERE character_id='SATOSHI-070';
DELETE FROM media_assets WHERE storage_path='assets/cards/SATOSHI-070.jpg';
DELETE FROM taxonomy_values WHERE taxonomy_key='class' AND key='Arch Sage' AND NOT EXISTS (SELECT 1 FROM cards WHERE class_id=taxonomy_values.id);
