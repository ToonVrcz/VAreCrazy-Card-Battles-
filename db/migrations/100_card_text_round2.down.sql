-- Revert 100: back to the pre-round-2 wording.
UPDATE cards SET rules_text = replace(rules_text, 'สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง 10', 'โจมตี LP ศัตรูโดยตรง 10') WHERE character_id = 'SPL-079';
UPDATE cards SET rules_text = replace(rules_text, 'สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง 15', 'โจมตี LP ฝ่ายตรงข้ามโดยตรง 15') WHERE character_id = 'SPL-087';
UPDATE cards SET rules_text = replace(rules_text, 'ที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู', 'ที่เลือดน้อยที่สุดฟื้นฟู') WHERE character_id IN ('TRP-046','TRP-048');
UPDATE cards SET rules_text = replace(rules_text, 'ที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ATK', 'ที่เลือดน้อยที่สุด ATK') WHERE character_id IN ('TRP-047','TRP-049');
UPDATE cards SET rules_text = replace(rules_text, 'ที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู', 'ที่บาดเจ็บที่สุดฟื้นฟู') WHERE character_id IN ('TRP-073');
UPDATE cards SET rules_text = replace(rules_text, 'ตัวละครฝ่ายเราตัวอื่นที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู HP 20', 'ตัวละครฝ่ายเราตัวอื่น 1 ตัว ฟื้นฟู HP 20') WHERE character_id IN ('TRP-023');
