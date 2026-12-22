-- Card text round 2 (owner 2026-12-22): wording now matches what the engine really does. DISPLAY TEXT ONLY; no stats, ops or rules change.
-- 1) Direct LP damage from a spell is effect damage, not an attack.
UPDATE cards SET rules_text = replace(rules_text, 'โจมตี LP ศัตรูโดยตรง 10', 'สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง 10') WHERE character_id = 'SPL-079';
UPDATE cards SET rules_text = replace(rules_text, 'โจมตี LP ฝ่ายตรงข้ามโดยตรง 15', 'สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง 15') WHERE character_id = 'SPL-087';
-- 2) Traps that heal / buff an ally pick it automatically: the ally with the lowest HP ratio (HP / max HP).
UPDATE cards SET rules_text = replace(rules_text, 'ที่เลือดน้อยที่สุดฟื้นฟู', 'ที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู') WHERE character_id IN ('TRP-046','TRP-048');
UPDATE cards SET rules_text = replace(rules_text, 'ที่เลือดน้อยที่สุด ATK', 'ที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ATK') WHERE character_id IN ('TRP-047','TRP-049');
UPDATE cards SET rules_text = replace(rules_text, 'ที่บาดเจ็บที่สุดฟื้นฟู', 'ที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู') WHERE character_id IN ('TRP-073');
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเราตัวอื่น 1 ตัว ฟื้นฟู HP 20', 'ตัวละครฝ่ายเราตัวอื่นที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู HP 20') WHERE character_id IN ('TRP-023');
