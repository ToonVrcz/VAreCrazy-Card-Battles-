UPDATE card_effects e SET description = b.description FROM card_effects_text_backup089 b WHERE b.id = e.id;
DROP TABLE IF EXISTS card_effects_text_backup089;
