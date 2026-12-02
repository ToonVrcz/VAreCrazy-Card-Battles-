-- Data fill: gender for Lv.40/70, Fusion BAMMIE<->JAOJAY and BOBO<->FOLLOW-YOU (both directions), LEON affiliation Among Us. Idempotent; no-op on an empty database.
-- Gender "LGBT" (SATOSHI) uses the existing taxonomy value 'other'. Lv.70 follows the Lv.40 of the same chain.
DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;
UPDATE cards c SET gender_id=(SELECT id FROM taxonomy_values WHERE taxonomy_key='gender' AND key=v.g)
 FROM (VALUES ('LALAPING-040','female'),('SATOSHI-040','other'),('TEE-040','male'),('NORMAN-040','male'),('FOLLOW-YOU-040','male')) AS v(cid,g)
 WHERE c.character_id=v.cid AND c.gender_id IS NULL;
UPDATE cards c70 SET gender_id=(SELECT c40.gender_id FROM cards c40 WHERE c40.chain_id=c70.chain_id AND c40.level=40)
 WHERE c70.level=70 AND c70.gender_id IS NULL AND (SELECT c40.gender_id FROM cards c40 WHERE c40.chain_id=c70.chain_id AND c40.level=40) IS NOT NULL;
INSERT INTO card_fusion_partners(card_id, partner_chain_id, hp_bonus, atk_bonus, def_bonus)
SELECT c.id, pb.id, 20, 5, 0 FROM (VALUES ('bammie','jaojay'),('jaojay','bammie'),('bobo','follow-you'),('follow-you','bobo')) AS v(a,b)
JOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15
ON CONFLICT (card_id, partner_chain_id) DO UPDATE SET hp_bonus=20, atk_bonus=5, def_bonus=0
 WHERE card_fusion_partners.hp_bonus=0 AND card_fusion_partners.atk_bonus=0 AND card_fusion_partners.def_bonus=0;
INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'เจ้าของกำหนด' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key='among-us' WHERE c.character_id='LEON-S-KENNEDY-015' ON CONFLICT DO NOTHING;
END $mig$;
