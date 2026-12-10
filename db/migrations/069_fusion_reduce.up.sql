-- Fusion stats ordered by summon difficulty (owner 2026-12-10): Lv15 < Signature < Fusion < Evo Lv40 < Lv70 < Lv99.
-- Second stacked card 50% -> 30%; any-pair bonus HP+20/ATK+10 -> HP+10/ATK+5 (avg Fusion ~119/39/14: above Lv15 ~84/26/11, below Evo Lv40 ~152/52).
-- Guarded by the old values so owner edits made in the CMS are not overwritten.
UPDATE game_rules SET value = jsonb_set(value, '{bottom_card_percent}', '30')
 WHERE key='fusion_stack_stats' AND (value->>'bottom_card_percent')::int = 50;
UPDATE game_rules SET value = jsonb_set(jsonb_set(value, '{hp}', '10'), '{atk}', '5')
 WHERE key='fusion_any_pair' AND (value->>'hp')::int = 20 AND (value->>'atk')::int = 10;
