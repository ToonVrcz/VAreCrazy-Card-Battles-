UPDATE cards SET rules_text = rules_text || E'\nเงื่อนไข: ตัวละครฝ่ายตรงข้ามต้องมีเลเวลไม่สูงกว่าตัวของฝ่ายเรา' WHERE character_id='SPL-007' AND rules_text NOT LIKE '%เลเวลไม่สูงกว่า%';
