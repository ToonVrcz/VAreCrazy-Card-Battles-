UPDATE cards c SET rules_text=b.old_text FROM card_text_clarity_backup_099 b WHERE b.entity='card_rules' AND c.id::text=b.row_id AND c.rules_text IS NOT DISTINCT FROM b.new_text;
UPDATE card_effects e SET description=b.old_text FROM card_text_clarity_backup_099 b WHERE b.entity='effect_description' AND e.id::text=b.row_id AND e.description IS NOT DISTINCT FROM b.new_text;
DROP TABLE IF EXISTS card_text_clarity_backup_099;
