-- The zero bonuses that were filled in cannot be told apart from deliberate values afterwards, so only the rule is removed.
DELETE FROM game_rules WHERE key = 'fusion_any_pair';
