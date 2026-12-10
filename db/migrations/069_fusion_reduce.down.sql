UPDATE game_rules SET value = jsonb_set(value, '{bottom_card_percent}', '50')
 WHERE key='fusion_stack_stats' AND (value->>'bottom_card_percent')::int = 30;
UPDATE game_rules SET value = jsonb_set(jsonb_set(value, '{hp}', '20'), '{atk}', '10')
 WHERE key='fusion_any_pair' AND (value->>'hp')::int = 10 AND (value->>'atk')::int = 5;
