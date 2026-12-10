-- Fusion balance (owner 2026-12-10, option 1): power should follow difficulty of use (Lv15 < Signature < Fusion < Evo).
-- The stacked second card now adds no stats (bottom 50% -> 0%) and the any-pair bonus drops HP+20/ATK+10 -> 0/0.
-- Guarded by the old values so owner edits made in the CMS are not overwritten.
UPDATE game_rules SET value = jsonb_set(value, '{bottom_card_percent}', '0')
 WHERE key='fusion_stack_stats' AND (value->>'bottom_card_percent')::int = 50;
UPDATE game_rules SET value = jsonb_set(jsonb_set(value, '{hp}', '0'), '{atk}', '0')
 WHERE key='fusion_any_pair' AND (value->>'hp')::int = 20 AND (value->>'atk')::int = 10;
