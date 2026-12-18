-- Restore the old game groups (rows saved by the up migration) and drop the teams.
DELETE FROM affiliation_synergies; DELETE FROM card_affiliations;
INSERT INTO card_affiliations SELECT * FROM synergy_092_card_affiliations;
INSERT INTO affiliation_synergies SELECT * FROM synergy_092_synergies;
DROP TABLE affiliation_skills;
DELETE FROM taxonomy_values WHERE taxonomy_key='affiliation' AND key IN ('team-lightning','team-moon','team-sun','team-wanderer','team-north','team-iron-guild','team-south-wind');
DROP TABLE synergy_092_card_affiliations; DROP TABLE synergy_092_synergies;
UPDATE game_rules SET value='{"hp":10,"def":4}', label='เพดาน Game Synergy ต่อใบ (HP / DEF)' WHERE key='synergy_cap';
