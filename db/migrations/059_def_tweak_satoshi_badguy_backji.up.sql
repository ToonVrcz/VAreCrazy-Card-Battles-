-- Balance recheck (200 games each, 2026-12-08): SATOSHI/BADGUY ~60% win, BACKJI ~38%. Owner: only DEF may change (HP/ATK stay).
UPDATE cards SET def=14 WHERE character_id='SATOSHI-015' AND def=17;
UPDATE cards SET def=12 WHERE character_id='BADGUY-015' AND def=14;
UPDATE cards SET def=16 WHERE character_id='BACKJI-015' AND def=12;
