-- restores the previous display names
UPDATE cards SET name='Mage' WHERE character_id='PIKACHU-015' AND name='RAT THUNDER';
UPDATE cards SET name='Necromancer' WHERE character_id='LEON-S-KENNEDY-015' AND name='FEAW THE NECRO';
UPDATE cards SET name='Fighter' WHERE character_id='1GOKU-015' AND name='GUIDETEN';
UPDATE cards SET name='Warlord' WHERE character_id='1GOKU-040' AND name='GUIDETEN';
UPDATE evolution_chains SET name='PIKACHU' WHERE key='pikachu' AND name='RAT THUNDER';
UPDATE evolution_chains SET name='LEON S KENNEDY' WHERE key='leon-s-kennedy' AND name='FEAW THE NECRO';
UPDATE evolution_chains SET name='1GOKU' WHERE key='1goku' AND name='GUIDETEN';
UPDATE taxonomy_values SET name='Among Us' WHERE taxonomy_key='affiliation' AND key='among-us' AND name='Detective';
UPDATE taxonomy_values SET name='Goose Goose Duck' WHERE taxonomy_key='affiliation' AND key='goose-goose-duck' AND name='Psychology';
UPDATE taxonomy_values SET name='R.O.V' WHERE taxonomy_key='affiliation' AND key='rov' AND name='MMORPG';
UPDATE taxonomy_values SET name='WarZ' WHERE taxonomy_key='affiliation' AND key='warz' AND name='Survivor';
UPDATE taxonomy_values SET name='Ragnarok' WHERE taxonomy_key='affiliation' AND key='ragnarok' AND name='RPG';
UPDATE taxonomy_values SET name='Roblox' WHERE taxonomy_key='affiliation' AND key='roblox' AND name='Adventure';
UPDATE taxonomy_values SET name='FiveM' WHERE taxonomy_key='affiliation' AND key='fivem' AND name='Apocalypse';
UPDATE card_story_links SET name='รันแกงซ์ FiveM' WHERE name='รันแกงซ์ Apocalypse';
UPDATE cards SET rules_text=replace(rules_text,'GUIDETEN','1GOKU') WHERE character_id='SPL-011' AND rules_text LIKE '%GUIDETEN%';
UPDATE cards SET rules_text=replace(rules_text,'RAT THUNDER','PIKACHU') WHERE character_id='SPL-026' AND rules_text LIKE '%RAT THUNDER%';
UPDATE cards SET rules_text=replace(rules_text,'FEAW THE NECRO','LEON-S-KENNEDY') WHERE character_id='TRP-016' AND rules_text LIKE '%FEAW THE NECRO%';
