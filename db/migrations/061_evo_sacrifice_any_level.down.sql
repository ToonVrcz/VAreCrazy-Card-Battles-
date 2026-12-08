UPDATE game_rules SET value='true'::jsonb, label='สังเวยต้องเป็นการ์ดเลเวลเดียวกับตัวที่วิวัฒนาการ', updated_at=now() WHERE key='evolution_sacrifice_same_level' AND value='false'::jsonb;
