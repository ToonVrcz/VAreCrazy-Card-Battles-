-- Single-copy economy (owner 2026-12-16): Lv.15 characters join the random-draw pool. Tier follows the balance simulation win rate (card_balance, 60 games each):
-- top 10 = rare, next 15 = uncommon, the other 17 = common. Draw odds stay game_rules.draw_rates (58/24/12/4.5/1.5).
UPDATE cards SET in_draw=true, draw_tier='rare' WHERE card_type='character' AND level=15 AND character_id IN ('SMILE-015','BADGUY-015','SATOSHI-015','SOMYES-015','DNMAN-015','NONG-TAENGMO-015','POINT-015','LALAPING-015','LUCKY-015','ZEESKY-015');
UPDATE cards SET in_draw=true, draw_tier='uncommon' WHERE card_type='character' AND level=15 AND character_id IN ('ASUNA-015','I-M-GRAPE-015','JAOJAY-015','NORMAN-015','GOD-WA-015','TEE-015','BAMMIE-015','PIKACHU-015','SKYRA-015','THAI26-015','CUTIE-015','LEON-S-KENNEDY-015','SKYMOON-015','OUFILLING-015','BOBO-015');
UPDATE cards SET in_draw=true, draw_tier='common' WHERE card_type='character' AND level=15 AND in_draw=false;
