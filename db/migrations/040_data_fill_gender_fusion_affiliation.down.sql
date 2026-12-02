UPDATE cards SET gender_id=NULL WHERE character_id IN ('LALAPING-040','SATOSHI-040','TEE-040','NORMAN-040','FOLLOW-YOU-040','LALAPING-070','SATOSHI-070','FOLLOW-YOU-070');
DELETE FROM card_fusion_partners WHERE (card_id IN (SELECT id FROM cards WHERE character_id='BAMMIE-015') AND partner_chain_id=(SELECT id FROM evolution_chains WHERE key='jaojay'))
 OR (card_id IN (SELECT id FROM cards WHERE character_id='BOBO-015') AND partner_chain_id=(SELECT id FROM evolution_chains WHERE key='follow-you'));
UPDATE card_fusion_partners SET hp_bonus=0, atk_bonus=0, def_bonus=0
 WHERE (card_id IN (SELECT id FROM cards WHERE character_id='JAOJAY-015') AND partner_chain_id=(SELECT id FROM evolution_chains WHERE key='bammie'))
 OR (card_id IN (SELECT id FROM cards WHERE character_id='FOLLOW-YOU-015') AND partner_chain_id=(SELECT id FROM evolution_chains WHERE key='bobo'));
DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id='LEON-S-KENNEDY-015') AND value_id=(SELECT id FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key='among-us');
