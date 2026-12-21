UPDATE card_effects SET description = 'อัญเชิญ: ค้นการ์ด Evolution 1 ใบจากเด็คขึ้นมือ (1 ครั้ง/เกม)'
WHERE description = 'อัญเชิญ: ค้นการ์ด Evolution 1 ใบจากเด็คหรือสุสานขึ้นมือ (1 ครั้ง/เกม)'
  AND card_id IN (SELECT id FROM cards WHERE character_id = 'TAN-015');
