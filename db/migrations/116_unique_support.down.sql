UPDATE cards c SET support=b.support, rules_text=b.rules_text FROM cards_backup116 b WHERE c.id=b.id;
DROP TABLE IF EXISTS cards_backup116;
