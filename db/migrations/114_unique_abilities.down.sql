UPDATE card_effects e SET "trigger"=b."trigger", "target_text"=b."target_text", "action_text"=b."action_text", "condition_text"=b."condition_text", "cost_text"=b."cost_text", "duration"=b."duration", "use_limit"=b."use_limit", "description"=b."description", "config"=b."config" FROM card_effects_backup114 b WHERE e.id=b.id;
DROP TABLE IF EXISTS card_effects_backup114;
