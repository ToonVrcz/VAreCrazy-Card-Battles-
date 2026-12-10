-- Display-name rename (owner 2026-12-10). Names only: card ids, chain keys, taxonomy keys, UUIDs and all stats/effects are unchanged.
-- Every UPDATE is guarded by the old name, so a name edited later in the CMS is not overwritten.
UPDATE cards SET name='RAT THUNDER'   WHERE character_id='PIKACHU-015'       AND name='Mage';
UPDATE cards SET name='FEAW THE NECRO' WHERE character_id='LEON-S-KENNEDY-015' AND name='Necromancer';
UPDATE cards SET name='GUIDETEN'      WHERE character_id='1GOKU-015'         AND name='Fighter';
UPDATE cards SET name='GUIDETEN'      WHERE character_id='1GOKU-040'         AND name='Warlord';
-- Evolution chain display names (shown with the card) follow the new card names
UPDATE evolution_chains SET name='RAT THUNDER'    WHERE key='pikachu'        AND name='PIKACHU';
UPDATE evolution_chains SET name='FEAW THE NECRO' WHERE key='leon-s-kennedy' AND name='LEON S KENNEDY';
UPDATE evolution_chains SET name='GUIDETEN'       WHERE key='1goku'          AND name='1GOKU';
-- Game Synergy (affiliation) names: key stays, so every synergy group and card membership keeps working
UPDATE taxonomy_values SET name='Detective'  WHERE taxonomy_key='affiliation' AND key='among-us'         AND name='Among Us';
UPDATE taxonomy_values SET name='Psychology' WHERE taxonomy_key='affiliation' AND key='goose-goose-duck' AND name='Goose Goose Duck';
UPDATE taxonomy_values SET name='MMORPG'     WHERE taxonomy_key='affiliation' AND key='rov'              AND name='R.O.V';
UPDATE taxonomy_values SET name='Survivor'   WHERE taxonomy_key='affiliation' AND key='warz'             AND name='WarZ';
UPDATE taxonomy_values SET name='RPG'        WHERE taxonomy_key='affiliation' AND key='ragnarok'         AND name='Ragnarok';
UPDATE taxonomy_values SET name='Adventure'  WHERE taxonomy_key='affiliation' AND key='roblox'           AND name='Roblox';
UPDATE taxonomy_values SET name='Apocalypse' WHERE taxonomy_key='affiliation' AND key='fivem'            AND name='FiveM';
-- The Story row that carries the old game name in its title
UPDATE card_story_links SET name='รันแกงซ์ Apocalypse' WHERE name='รันแกงซ์ FiveM';
-- Signature spell/trap texts that name the character in their condition (display text only; the linked card id stays)
UPDATE cards SET rules_text=replace(rules_text,'1GOKU','GUIDETEN') WHERE character_id='SPL-011' AND rules_text LIKE '%1GOKU%';
UPDATE cards SET rules_text=replace(rules_text,'PIKACHU','RAT THUNDER') WHERE character_id='SPL-026' AND rules_text LIKE '%PIKACHU%';
UPDATE cards SET rules_text=replace(rules_text,'LEON-S-KENNEDY','FEAW THE NECRO') WHERE character_id='TRP-016' AND rules_text LIKE '%LEON-S-KENNEDY%';
