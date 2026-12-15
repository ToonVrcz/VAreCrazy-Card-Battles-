DROP TABLE IF EXISTS tournament_prizes;
DROP TABLE IF EXISTS tournament_matches;
DROP TABLE IF EXISTS tournament_entries;
DROP TABLE IF EXISTS tournaments;
DELETE FROM feature_flags WHERE key = 'tournament';
