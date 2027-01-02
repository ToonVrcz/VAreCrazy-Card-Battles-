UPDATE cards c SET rules_text = b.rules_text FROM cards_backup117 b WHERE c.id = b.id;
DROP TABLE cards_backup117;
