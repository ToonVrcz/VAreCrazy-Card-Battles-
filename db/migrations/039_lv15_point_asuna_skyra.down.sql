DELETE FROM card_fusion_partners WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('POINT-015','ASUNA-015','SKYRA-015'))
  OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ('point','asuna','skyra'));
DELETE FROM card_story_links WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('POINT-015','ASUNA-015','SKYRA-015'))
  OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ('point','asuna','skyra'));
DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('POINT-015','ASUNA-015','SKYRA-015'));
DELETE FROM player_cards WHERE card_id IN ('POINT-015','ASUNA-015','SKYRA-015');
DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('POINT-015','ASUNA-015','SKYRA-015'));
DELETE FROM cards WHERE character_id IN ('POINT-015','ASUNA-015','SKYRA-015');
DELETE FROM evolution_chains WHERE key IN ('point','asuna','skyra');
DELETE FROM media_assets WHERE storage_path IN ('assets/cards/POINT-015.jpg','assets/cards/ASUNA-015.jpg','assets/cards/SKYRA-015.jpg');
DELETE FROM taxonomy_values WHERE taxonomy_key='class' AND key IN ('Voice Conjurer','Healer Priestess','Storm Mage') AND NOT EXISTS (SELECT 1 FROM cards WHERE class_id=taxonomy_values.id);
DELETE FROM player_cards WHERE card_id IN ('TRP-035','SPL-050','SPL-051');
DELETE FROM cards WHERE character_id IN ('TRP-035','SPL-050','SPL-051');
DELETE FROM media_assets WHERE storage_path IN ('assets/cards/TRP-035.jpg','assets/cards/SPL-050.jpg','assets/cards/SPL-051.jpg');
