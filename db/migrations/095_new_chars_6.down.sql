DELETE FROM story_enemy_decks WHERE card_id IN ('NOTE-015','LEGO-015','MELODY-015','NENE-015','KK-015','CAT-015');
DELETE FROM card_story_links WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('NOTE-015','LEGO-015','MELODY-015','NENE-015','KK-015','CAT-015')) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ('note','lego','melody','nene','kk','cat'));
DELETE FROM card_fusion_partners WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('NOTE-015','LEGO-015','MELODY-015','NENE-015','KK-015','CAT-015')) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ('note','lego','melody','nene','kk','cat'));
DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('NOTE-015','LEGO-015','MELODY-015','NENE-015','KK-015','CAT-015'));
DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ('NOTE-015','LEGO-015','MELODY-015','NENE-015','KK-015','CAT-015'));
DELETE FROM cards WHERE character_id IN ('SPL-072','TRP-061','SPL-073','TRP-062','TRP-063','SPL-074');
DELETE FROM cards WHERE character_id IN ('NOTE-015','LEGO-015','MELODY-015','NENE-015','KK-015','CAT-015');
DELETE FROM evolution_chains WHERE key IN ('note','lego','melody','nene','kk','cat');
