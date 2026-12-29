DELETE FROM affiliation_skills WHERE affiliation_id IN (SELECT id FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key IN ('pack-follow-you','pack-lalaping','pack-satoshi'));
DELETE FROM affiliation_synergies WHERE affiliation_id IN (SELECT id FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key IN ('pack-follow-you','pack-lalaping','pack-satoshi'));
DELETE FROM card_affiliations WHERE value_id IN (SELECT id FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key IN ('pack-follow-you','pack-lalaping','pack-satoshi'));
DELETE FROM taxonomy_values WHERE id IN (SELECT id FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key IN ('pack-follow-you','pack-lalaping','pack-satoshi'));
