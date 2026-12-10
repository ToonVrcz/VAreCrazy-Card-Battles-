-- Owner 2026-12-10: the swap spell SPL-007 may take an enemy unit of ANY level (to fight Evolution units). Removes the level condition added by 070 from the card text (the engine no longer enforces it).
UPDATE cards SET rules_text = replace(rules_text, E'\nเงื่อนไข: ตัวละครฝ่ายตรงข้ามต้องมีเลเวลไม่สูงกว่าตัวของฝ่ายเรา', '') WHERE character_id='SPL-007';
