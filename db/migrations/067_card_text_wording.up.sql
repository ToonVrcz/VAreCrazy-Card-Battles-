-- Card text wording pass (owner 2026-12-10, handoff VAreCrazy_Card_Text_Review_Handoff). DISPLAY TEXT ONLY: touches cards.rules_text and card_effects.description.
-- Every explicit UPDATE is guarded by the exact old text read from production on 2026-12-10, so a text edited later in the CMS is never overwritten.
-- No HP/ATK/DEF/number/trigger/target/condition/cost/duration/use_limit and no engine-parsed column (action_text/target_text/condition_text/cost_text) is changed.
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='1GOKU-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 20 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='1GOKU-040') AND sort_order=0 AND description='เมื่อโจมตี ATK +20 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้ถูกทำลาย เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 10' WHERE card_id=(SELECT id FROM cards WHERE character_id='1GOKU-040') AND sort_order=1 AND description='เมื่อถูกทำลาย ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 10';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม ฟื้นฟู HP 30 ให้ตัวละครฝ่ายเรา 1 ตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='ASUNA-015') AND sort_order=0 AND description='เมื่อถูกเรียก ฟื้น HP 30 ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม ฟื้นฟู HP 30 ให้ตัวละครฝ่ายเรา 1 ตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='BABY-015') AND sort_order=0 AND description='เมื่อถูกเรียก ฟื้น HP 30 ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตีตัวละครที่มี HP ปัจจุบันน้อยกว่าการ์ดใบนี้ เพิ่ม ATK 15 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='BACKJI-015') AND sort_order=0 AND description='เมื่อโจมตีเป้าหมายที่ HP น้อยกว่าตัวเอง ATK +15 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตีตัวละครที่มี HP ปัจจุบันน้อยกว่าการ์ดใบนี้ เพิ่ม ATK 15 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='BADGUY-015') AND sort_order=0 AND description='เมื่อโจมตีเป้าหมายที่ HP น้อยกว่าตัวเอง ATK +15 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตีตัวละครที่มี HP ปัจจุบันน้อยกว่าการ์ดใบนี้ เพิ่ม ATK 20 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='BADGUY-040') AND sort_order=0 AND description='เมื่อโจมตีเป้าหมายที่ HP น้อยกว่าตัวเอง ATK +20 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้ถูกทำลาย เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 15' WHERE card_id=(SELECT id FROM cards WHERE character_id='BADGUY-040') AND sort_order=1 AND description='เมื่อถูกทำลาย ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 15';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='BAM-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='BAMMIE-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='BOBO-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม จั่วการ์ด 1 ใบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='CHAEM-015') AND sort_order=0 AND description='เมื่อถูกเรียก จั่วการ์ด 1 ใบ';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 5' WHERE card_id=(SELECT id FROM cards WHERE character_id='CUTIE-015') AND sort_order=0 AND description='เมื่อถูกเรียก ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 5 หน่วย';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 5 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='DNMAN-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +5 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม จั่วการ์ด 1 ใบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='FOLLOW-YOU-015') AND sort_order=0 AND description='เมื่อถูกเรียก จั่วการ์ด 1 ใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 20 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='FOLLOW-YOU-040') AND sort_order=0 AND description='เมื่อโจมตี ATK +20 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้วิวัฒนาการสำเร็จ เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 30' WHERE card_id=(SELECT id FROM cards WHERE character_id='FOLLOW-YOU-070') AND sort_order=0 AND description='เมื่อวิวัฒนาการเป็นร่างนี้ ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 30';
UPDATE card_effects SET description='ต่อเนื่อง: ตัวละครฝ่ายเราทุกตัว ATK +5' WHERE card_id=(SELECT id FROM cards WHERE character_id='FOLLOW-YOU-070') AND sort_order=1 AND description='ต่อเนื่อง: ตัวละครฝ่ายเราทุกใบ ATK +5';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตีและทำลายตัวละครเป้าหมายได้สำเร็จ จั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='GOD-WA-015') AND sort_order=0 AND description='เมื่อโจมตีและทำให้เป้าหมายถูกทำลาย จั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อเริ่มเทิร์นของคุณ เพิ่ม ATK 5 ให้การ์ดใบนี้อย่างถาวร (สูงสุด +15)' WHERE card_id=(SELECT id FROM cards WHERE character_id='I-M-GRAPE-015') AND sort_order=0 AND description='เริ่มเทิร์น ATK +5 ถาวร (สูงสุด +15)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตีและทำลายตัวละครเป้าหมายได้สำเร็จ จั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='JAOJAY-015') AND sort_order=0 AND description='เมื่อโจมตีและทำให้เป้าหมายถูกทำลาย จั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 10 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='LALAPING-015') AND sort_order=0 AND description='จบเทิร์น ฟื้น HP 10 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 5 ให้ตัวละครฝ่ายเราทุกตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='LALAPING-040') AND sort_order=0 AND description='จบเทิร์น ฟื้น HP 5 ให้ตัวละครฝ่ายเราทุกใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้วิวัฒนาการสำเร็จ ฟื้นฟู HP 50 ให้ตัวละครฝ่ายเรา 1 ตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='LALAPING-070') AND sort_order=0 AND description='เมื่อวิวัฒนาการเป็นร่างนี้ ฟื้น HP 50 ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='ต่อเนื่อง: ตัวละครฝ่ายเราทุกตัว HP +10' WHERE card_id=(SELECT id FROM cards WHERE character_id='LALAPING-070') AND sort_order=1 AND description='ต่อเนื่อง: ตัวละครฝ่ายเราทุกใบ HP +10';
UPDATE card_effects SET description='เมื่อมีตัวละครฝ่ายเราถูกส่งลงสุสาน เพิ่ม ATK 5 ให้การ์ดใบนี้จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='LEON-S-KENNEDY-015') AND sort_order=0 AND description='เมื่อตัวละครฝ่ายเราลงสุสาน ATK +5 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 5 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='LINLADA-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +5 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='ในเทิร์นที่อัญเชิญการ์ดใบนี้ลงสนาม การ์ดใบนี้จะไม่สามารถถูกเลือกเป็นเป้าหมายของเอฟเฟกต์ฝ่ายตรงข้ามได้' WHERE card_id=(SELECT id FROM cards WHERE character_id='LORDNAM-015') AND sort_order=0 AND description='ในเทิร์นที่ถูกเรียก จะไม่ถูกเลือกเป็นเป้าหมายของเอฟเฟกต์ฝ่ายตรงข้าม';
UPDATE card_effects SET description='ในเทิร์นที่อัญเชิญการ์ดใบนี้ลงสนาม การ์ดใบนี้จะไม่สามารถถูกเลือกเป็นเป้าหมายของเอฟเฟกต์ฝ่ายตรงข้ามได้' WHERE card_id=(SELECT id FROM cards WHERE character_id='LUCKY-015') AND sort_order=0 AND description='ในเทิร์นที่ถูกเรียก จะไม่ถูกเลือกเป็นเป้าหมายของเอฟเฟกต์ฝ่ายตรงข้าม';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 5 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='MELON-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +5 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='MIKI-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม ทิ้งการ์ดจากมือ 1 ใบ แล้วจั่วการ์ด 1 ใบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='MON-015') AND sort_order=0 AND description='เมื่อถูกเรียก ทิ้งการ์ดจากมือ 1 ใบ เพื่อจั่วการ์ด 1 ใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตีและทำลายตัวละครเป้าหมายได้สำเร็จ จั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='NONG-TAENGMO-015') AND sort_order=0 AND description='เมื่อโจมตีและทำให้เป้าหมายถูกทำลาย จั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='NORMAN-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 20 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='NORMAN-040') AND sort_order=0 AND description='เมื่อโจมตี ATK +20 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อเริ่มเทิร์นของคุณ ฟื้นฟู HP 10 ให้การ์ดใบนี้' WHERE card_id=(SELECT id FROM cards WHERE character_id='NORMAN-040') AND sort_order=1 AND description='เริ่มเทิร์น ฟื้น HP 10 ให้ตัวเอง';
UPDATE card_effects SET description='เมื่อมีตัวละครฝ่ายเราถูกส่งลงสุสาน เพิ่ม ATK 5 ให้การ์ดใบนี้จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='OUFILLING-015') AND sort_order=0 AND description='เมื่อตัวละครฝ่ายเราลงสุสาน ATK +5 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 5' WHERE card_id=(SELECT id FROM cards WHERE character_id='PIKACHU-015') AND sort_order=0 AND description='เมื่อถูกเรียก ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 5';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม จั่วการ์ด 1 ใบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='PK-015') AND sort_order=0 AND description='เมื่อถูกเรียก จั่วการ์ด 1 ใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='PKXCY-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อเริ่มเทิร์นของคุณ เพิ่ม ATK 5 ให้การ์ดใบนี้อย่างถาวร (สูงสุด +15)' WHERE card_id=(SELECT id FROM cards WHERE character_id='POINT-015') AND sort_order=0 AND description='เริ่มเทิร์น ATK +5 ถาวร (สูงสุด +15)';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 10 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='SATOSHI-015') AND sort_order=0 AND description='จบเทิร์น ฟื้น HP 10 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 10 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='SATOSHI-040') AND sort_order=0 AND description='จบเทิร์น ฟื้น HP 10 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้ถูกทำลาย ฟื้นฟู HP 20 ให้ตัวละครฝ่ายเรา 1 ตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='SATOSHI-040') AND sort_order=1 AND description='เมื่อถูกทำลาย ฟื้น HP 20 ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 15 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='SATOSHI-070') AND sort_order=0 AND description='จบเทิร์น ฟื้น HP 15 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้ถูกทำลาย ฟื้นฟู HP 40 ให้ตัวละครฝ่ายเรา 1 ตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='SATOSHI-070') AND sort_order=1 AND description='เมื่อถูกทำลาย ฟื้น HP 40 ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม ATK 10 อย่างถาวร' WHERE card_id=(SELECT id FROM cards WHERE character_id='SKYMOON-015') AND sort_order=0 AND description='เมื่อถูกเรียก ATK +10 ถาวร ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 5' WHERE card_id=(SELECT id FROM cards WHERE character_id='SKYRA-015') AND sort_order=0 AND description='เมื่อถูกเรียก ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 5';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 10 ให้ตัวละครฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='SMILE-015') AND sort_order=0 AND description='จบเทิร์น ฟื้น HP 10 ให้ตัวละครฝ่ายเรา 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด ATK ลง 10 จนจบเทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='SOMYES-015') AND sort_order=0 AND description='เมื่อถูกเรียก เลือกตัวละครฝ่ายตรงข้าม 1 ใบ ATK −10 จนจบเทิร์น';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม ค้นหาการ์ด Evolution 1 ใบจาก Main Deck แล้วนำขึ้นมือ' WHERE card_id=(SELECT id FROM cards WHERE character_id='TAN-015') AND sort_order=0 AND description='เมื่อถูกเรียก ค้นการ์ด Evolution 1 ใบจาก Main Deck ขึ้นมือ';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม ATK 15 จนจบเทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='TEE-015') AND sort_order=0 AND description='เมื่อถูกเรียก ATK +15 จนจบเทิร์น ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้วิวัฒนาการสำเร็จ เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม ATK 20 จนจบเทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='TEE-040') AND sort_order=0 AND description='เมื่อวิวัฒนาการเป็นร่างนี้ ATK +20 จนจบเทิร์น ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่อจบเทิร์นของคุณ ฟื้นฟู HP 10 ให้การ์ดใบนี้' WHERE card_id=(SELECT id FROM cards WHERE character_id='TEE-040') AND sort_order=1 AND description='จบเทิร์น ฟื้น HP 10 ให้ตัวเอง';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี เพิ่ม ATK 10 จนจบเทิร์น (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='THAI26-015') AND sort_order=0 AND description='เมื่อโจมตี ATK +10 จนจบเทิร์น (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้ถูกทำลาย ฟื้นฟู HP 20 ให้ตัวละครฝ่ายเรา 1 ตัว' WHERE card_id=(SELECT id FROM cards WHERE character_id='THAI32-015') AND sort_order=0 AND description='เมื่อถูกทำลาย ฟื้น HP 20 ให้ตัวละครฝ่ายเรา 1 ใบ';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม ทิ้งการ์ดจากมือ 1 ใบ แล้วจั่วการ์ด 1 ใบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='THOMAS-015') AND sort_order=0 AND description='เมื่อถูกเรียก ทิ้งการ์ดจากมือ 1 ใบ เพื่อจั่วการ์ด 1 ใบ';
UPDATE card_effects SET description='เมื่อการ์ดใบนี้โจมตี ทิ้งการ์ดจากมือ 1 ใบ แล้วจั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)' WHERE card_id=(SELECT id FROM cards WHERE character_id='WENDYWENDIE-015') AND sort_order=0 AND description='เมื่อโจมตี ทิ้งการ์ดจากมือ 1 ใบ เพื่อจั่วการ์ด 1 ใบ (1 ครั้ง/เทิร์น)';
UPDATE card_effects SET description='เมื่ออัญเชิญการ์ดใบนี้ลงสนาม เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วลด HP ลง 10' WHERE card_id=(SELECT id FROM cards WHERE character_id='ZEESKY-015') AND sort_order=0 AND description='เมื่อถูกเรียก ลด HP ตัวละครฝ่ายตรงข้าม 1 ใบ 10';
UPDATE cards SET rules_text='ใช้วิวัฒนาการตัวละครฝ่ายเราได้ทุกตัว: ทิ้งการ์ดนี้จากมือ 1 ใบต่อการวิวัฒนาการ 1 ขั้น พร้อมสังเวยตัวละครบนสนาม 1/2/3 ตัว (Lv.15→40→70→99)' WHERE character_id='EVO-001' AND rules_text='ใช้วิวัฒนาการตัวละครได้ทุกใบ: ทิ้งการ์ดนี้จากมือ 1 ใบต่อ 1 ขั้น พร้อมสังเวยตัวละครหน้าเปิด 1/2/3 ใบ (Lv.15→40→70→99)';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วสร้างความเสียหาย 20' WHERE character_id='SPL-001' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละครของศัตรู 1 ตัว: ได้รับความเสียหาย 20';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละครฝ่ายเรา 1 ตัว แล้วฟื้นฟู HP 30 (ไม่เกิน HP สูงสุด)' WHERE character_id='SPL-002' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละครของคุณ 1 ตัว: ฟื้น HP 30 (ไม่เกิน HP สูงสุด)';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม DEF 15 จนจบเทิร์น (ใช้ได้ 1 ครั้งต่อตัวต่อเทิร์น)' WHERE character_id='SPL-003' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละครของคุณ 1 ตัว: DEF +15 จนจบเทิร์น (ใช้ได้ 1 ครั้งต่อตัวต่อเทิร์น)';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม ATK 15 จนจบเทิร์น (ใช้ได้ 1 ครั้งต่อตัวต่อเทิร์น)' WHERE character_id='SPL-004' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละครของคุณ 1 ตัว: ATK +15 จนจบเทิร์น (ใช้ได้ 1 ครั้งต่อตัวต่อเทิร์น)';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
จั่วการ์ด 2 ใบ' WHERE character_id='SPL-005' AND rules_text='ใช้ในเฟสหลัก
คุณจั่วการ์ด 2 ใบ';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละคร Lv.15 ในสุสานฝ่ายเรา 1 ใบ แล้วนำกลับขึ้นมือ (มือของคุณต้องมีช่องว่าง)' WHERE character_id='SPL-006' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละคร Lv.15 ในสุสานของคุณ 1 ใบ: นำกลับขึ้นมือ (มือต้องไม่เต็ม)';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละครฝ่ายเรา 1 ตัว และตัวละครฝ่ายตรงข้าม 1 ตัว แล้วสลับตำแหน่งกัน (ตัวของฝ่ายเราไปอยู่ฝั่งฝ่ายตรงข้าม ตัวของฝ่ายตรงข้ามมาอยู่ฝั่งฝ่ายเรา)' WHERE character_id='SPL-007' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละครของคุณ 1 ตัว และตัวละครของศัตรู 1 ตัว: สลับที่กัน (ตัวของคุณไปอยู่ฝั่งศัตรู ตัวของศัตรูมาอยู่ฝั่งคุณ)';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
ฝ่ายตรงข้ามไม่สามารถโจมตีได้ในเทิร์นถัดไปของฝ่ายตรงข้าม' WHERE character_id='SPL-008' AND rules_text='ใช้ในเฟสหลัก
ศัตรูโจมตีไม่ได้ในเทิร์นถัดไปของศัตรู';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วทำให้ติดพิษ ได้รับความเสียหาย 5 เมื่อเริ่มเทิร์นของฝ่ายตรงข้าม เป็นเวลา 3 เทิร์น' WHERE character_id='SPL-009' AND rules_text='ใช้ในเฟสหลัก
เลือกตัวละครของศัตรู 1 ตัว: ติดพิษ ได้รับความเสียหาย 5 ต่อเทิร์นของศัตรู เป็นเวลา 3 เทิร์น';
UPDATE cards SET rules_text='ใช้ในเฟสหลัก
เลือกกับดักที่คว่ำอยู่ของฝ่ายตรงข้าม 1 ใบ แล้วทำลายและส่งลงสุสาน' WHERE character_id='SPL-010' AND rules_text='ใช้ในเฟสหลัก
เลือกกับดักที่คว่ำอยู่ของศัตรู 1 ใบ: ทำลายแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ฝ่ายตรงข้ามประกาศโจมตี
ผล: ยกเลิกการโจมตีนั้น (ไม่มีความเสียหายเกิดขึ้น)
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน ตั้งแล้วใช้ได้ตั้งแต่เทิร์นถัดไป' WHERE character_id='TRP-001' AND rules_text='ทำงานเมื่อ: ศัตรูประกาศโจมตี
ผล: ยกเลิกการโจมตีนั้น (ไม่มีความเสียหายเกิดขึ้น)
ใช้ได้ครั้งเดียวแล้วลงสุสาน ตั้งแล้วใช้ได้ตั้งแต่เทิร์นถัดไป';
UPDATE cards SET rules_text='ทำงานเมื่อ: ฝ่ายตรงข้ามประกาศโจมตี
ผล: การโจมตียังเกิดขึ้น แต่ตัวละครที่โจมตีจะได้รับความเสียหายสะท้อนเท่ากับครึ่งหนึ่งของความเสียหายที่มันทำ (ปัดลง)
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-002' AND rules_text='ทำงานเมื่อ: ศัตรูประกาศโจมตี
ผล: การโจมตียังเกิดขึ้น แต่ตัวที่โจมตี (ฝั่งศัตรู) ได้รับความเสียหายสะท้อนเท่ากับครึ่งหนึ่งของความเสียหายที่มันทำ (ปัดลง)
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ฝ่ายตรงข้ามโจมตี LP ของคุณโดยตรง
ผล: ความเสียหายต่อ LP ของคุณเหลือครึ่งหนึ่ง (ปัดลง)
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-003' AND rules_text='ทำงานเมื่อ: ศัตรูโจมตี LP ของคุณโดยตรง
ผล: ความเสียหายต่อ LP ของคุณเหลือครึ่งหนึ่ง (ปัดลง)
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ฝ่ายตรงข้ามอัญเชิญหรือฟิวชั่นตัวละครลงสนาม
ผล: ตัวละครตัวนั้นจะไม่สามารถโจมตีได้ในเทิร์นถัดไปของฝ่ายตรงข้าม
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-004' AND rules_text='ทำงานเมื่อ: ศัตรูเรียกหรือฟิวชั่นตัวละครลงสนาม
ผล: ตัวละครตัวนั้นของศัตรูถูกห้ามโจมตีในเทิร์นถัดไปของศัตรู
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ฝ่ายตรงข้ามวิวัฒนาการ
ผล: ยกเลิกการวิวัฒนาการนั้น ส่งการ์ดวิวัฒนาการที่ฝ่ายตรงข้ามใช้ลงสุสาน นำตัวละครกลับสู่ร่างเดิม และไม่ต้องสังเวยตัวละคร
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-005' AND rules_text='ทำงานเมื่อ: ศัตรูวิวัฒนาการ
ผล: ยกเลิกการวิวัฒนาการนั้น การ์ดวิวัฒนาการที่ศัตรูใช้ลงสุสาน ร่างใหม่กลับไปอยู่ที่เดิม และไม่ต้องสังเวย
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: จบเทิร์นของฝ่ายตรงข้าม
ผล: ตัวละครของฝ่ายตรงข้ามที่มี ATK สูงสุดได้รับความเสียหาย 15
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-006' AND rules_text='ทำงานเมื่อ: จบเทิร์นของศัตรู
ผล: ตัวละครของศัตรูที่มี ATK สูงสุดได้รับความเสียหาย 15
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: เริ่มเทิร์นของฝ่ายตรงข้าม
ผล: ตัวละครทุกตัวของฝ่ายตรงข้ามได้รับความเสียหาย 5
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-007' AND rules_text='ทำงานเมื่อ: เริ่มเทิร์นของศัตรู
ผล: ตัวละครทุกตัวของศัตรูได้รับความเสียหาย 5
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ตัวละครฝ่ายเรากำลังจะถูกทำลาย
ผล: ตัวละครตัวนั้นไม่ถูกทำลาย และเหลือ HP 1
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-008' AND rules_text='ทำงานเมื่อ: ตัวละครของคุณจะถูกทำลาย
ผล: ตัวนั้นไม่ถูกทำลาย เหลือ HP 1
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ฝ่ายตรงข้ามประกาศโจมตี
ผล: ยกเลิกการโจมตีนั้น แล้วนำตัวละครที่โจมตีกลับขึ้นมือของเจ้าของ (หากมือเต็ม ให้ส่งลงสุสานแทน)
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-009' AND rules_text='ทำงานเมื่อ: ศัตรูประกาศโจมตี
ผล: ยกเลิกการโจมตี และตัวที่โจมตี (ฝั่งศัตรู) กลับขึ้นมือของศัตรู (ถ้ามือเต็มลงสุสานแทน)
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE cards SET rules_text='ทำงานเมื่อ: ตัวละครฝ่ายเราถูกส่งลงสุสาน
ผล: จั่วการ์ด 1 ใบ
ใช้ได้ครั้งเดียวแล้วส่งลงสุสาน' WHERE character_id='TRP-010' AND rules_text='ทำงานเมื่อ: ตัวละครของคุณลงสุสาน
ผล: คุณจั่วการ์ด 1 ใบ
ใช้ได้ครั้งเดียวแล้วลงสุสาน';
UPDATE card_effects SET description='ใช้เป็นเงื่อนไขวิวัฒนาการของตัวละครได้ทุกตัว ไม่มีโบนัสเพิ่มเติม' WHERE card_id=(SELECT id FROM cards WHERE character_id='EVO-001') AND description='ใช้เป็นเงื่อนไขวิวัฒนาการของตัวละครได้ทุกใบ ไม่มีโบนัสเพิ่ม';
UPDATE card_effects SET description='เลือกตัวละครฝ่ายตรงข้าม 1 ตัว แล้วสร้างความเสียหาย 20 (คิดตัวคูณธาตุ)' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-001') AND description='ดาเมจ 20 ใส่ตัวละครคู่ต่อสู้ 1 ตัว (คิดตัวคูณธาตุ)';
UPDATE card_effects SET description='เลือกตัวละครฝ่ายเรา 1 ตัว แล้วฟื้นฟู HP 30' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-002') AND description='ฟื้นฟู HP 30 ให้ตัวละครฝ่ายเรา 1 ตัว';
UPDATE card_effects SET description='เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม DEF 15 จนจบเทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-003') AND description='DEF +15 จนจบเทิร์น ให้ตัวละครฝ่ายเรา 1 ตัว';
UPDATE card_effects SET description='เลือกตัวละครฝ่ายเรา 1 ตัว แล้วเพิ่ม ATK 15 จนจบเทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-004') AND description='ATK +15 จนจบเทิร์น ให้ตัวละครฝ่ายเรา 1 ตัว';
UPDATE card_effects SET description='เลือกตัวละคร Lv.15 ในสุสานฝ่ายเรา 1 ใบ แล้วนำกลับขึ้นมือ' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-006') AND description='นำตัวละคร Lv.15 จากสุสาน 1 ใบขึ้นมือ';
UPDATE card_effects SET description='เลือกตัวละครฝ่ายเรา 1 ตัว และตัวละครฝ่ายตรงข้าม 1 ตัว แล้วสลับตำแหน่งกัน' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-007') AND description='สลับตำแหน่งตัวละครฝ่ายเรา 2 ตัวในสนาม';
UPDATE card_effects SET description='ฝ่ายตรงข้ามไม่สามารถโจมตีได้ในเทิร์นถัดไปของฝ่ายตรงข้าม' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-008') AND description='ตัวละครคู่ต่อสู้ 1 ตัวโจมตีไม่ได้ 1 เทิร์น';
UPDATE card_effects SET description='เลือกตัวละครฝ่ายตรงข้าม 1 ตัว ทำให้ติดพิษและได้รับความเสียหาย 5 เมื่อเริ่มเทิร์นของฝ่ายตรงข้าม เป็นเวลา 3 เทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-009') AND description='ตัวละครคู่ต่อสู้ 1 ตัวโดนดาเมจ 5 ต่อเทิร์น นาน 3 เทิร์น';
UPDATE card_effects SET description='เลือกกับดักที่คว่ำอยู่ของฝ่ายตรงข้าม 1 ใบ แล้วทำลายและส่งลงสุสาน' WHERE card_id=(SELECT id FROM cards WHERE character_id='SPL-010') AND description='ทำลายกับดักหน้าคว่ำของคู่ต่อสู้ 1 ใบ';
UPDATE card_effects SET description='เมื่อฝ่ายตรงข้ามประกาศโจมตี ยกเลิกการโจมตีนั้น และป้องกันความเสียหายจากการโจมตีครั้งนั้น' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-001') AND description='เมื่อคู่ต่อสู้โจมตี: ยกเลิกการโจมตีนั้น ผู้โจมตีไม่ทำดาเมจ';
UPDATE card_effects SET description='เมื่อฝ่ายตรงข้ามประกาศโจมตี การโจมตียังคงเกิดขึ้น และตัวละครที่โจมตีจะได้รับความเสียหายสะท้อนเท่ากับครึ่งหนึ่งของความเสียหายที่มันทำ (ปัดลง)' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-002') AND description='เมื่อคู่ต่อสู้โจมตี: สะท้อนดาเมจครึ่งหนึ่งกลับไปที่ผู้โจมตี';
UPDATE card_effects SET description='เมื่อฝ่ายตรงข้ามโจมตี LP ของคุณโดยตรง ลดความเสียหายที่ LP ได้รับลง 50% (ปัดลง)' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-003') AND description='เมื่อคู่ต่อสู้โจมตี LP ผู้เล่นโดยตรง: ดาเมจที่ LP ลดลง 50%';
UPDATE card_effects SET description='เมื่อฝ่ายตรงข้ามอัญเชิญตัวละคร ตัวละครตัวนั้นจะไม่สามารถโจมตีได้ 1 เทิร์น' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-004') AND description='เมื่อคู่ต่อสู้อัญเชิญตัวละคร: ตัวนั้นโจมตีไม่ได้ 1 เทิร์น';
UPDATE card_effects SET description='เมื่อฝ่ายตรงข้ามวิวัฒนาการ ยกเลิกการวิวัฒนาการนั้น ส่งการ์ดวิวัฒนาการที่ใช้ลงสุสาน' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-005') AND description='เมื่อคู่ต่อสู้วิวัฒนาการ: ยกเลิกการวิวัฒนาการ การ์ดอีโวที่ใช้ถูกทิ้ง';
UPDATE card_effects SET description='เมื่อจบเทิร์นของฝ่ายตรงข้าม ตัวละครของฝ่ายตรงข้ามที่มี ATK สูงสุดได้รับความเสียหาย 15' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-006') AND description='เมื่อจบเทิร์นคู่ต่อสู้: ตัวละครที่ ATK สูงสุดของคู่ต่อสู้ได้รับดาเมจ 15';
UPDATE card_effects SET description='เมื่อเริ่มเทิร์นของฝ่ายตรงข้าม ตัวละครทุกตัวของฝ่ายตรงข้ามได้รับความเสียหาย 5' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-007') AND description='เมื่อเริ่มเทิร์นคู่ต่อสู้: ตัวละครทุกตัวของคู่ต่อสู้ได้รับดาเมจ 5';
UPDATE card_effects SET description='เมื่อตัวละครฝ่ายเรากำลังจะถูกทำลาย ป้องกันการทำลายนั้นและทำให้ตัวละครตัวนั้นเหลือ HP 1' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-008') AND description='เมื่อตัวละครฝ่ายเรากำลังจะถูกทำลาย: ตัวนั้นรอดไว้ด้วย HP 1';
UPDATE card_effects SET description='เมื่อฝ่ายตรงข้ามประกาศโจมตี ยกเลิกการโจมตีนั้น แล้วนำตัวละครที่โจมตีกลับขึ้นมือของเจ้าของ (หากมือเต็ม ให้ส่งลงสุสานแทน)' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-009') AND description='เมื่อคู่ต่อสู้โจมตี: ส่งตัวละครที่โจมตีกลับขึ้นมือเจ้าของ';
UPDATE card_effects SET description='เมื่อตัวละครฝ่ายเราถูกส่งลงสุสาน จั่วการ์ด 1 ใบ' WHERE card_id=(SELECT id FROM cards WHERE character_id='TRP-010') AND description='เมื่อตัวละครฝ่ายเราลงสุสาน: จั่วการ์ด 1 ใบ';
-- Mass pass for the remaining cards (Signature / board / draw / rare): unify vocabulary in display text only.
-- Cards rewritten explicitly above (and the three left for owner confirmation) are excluded from the mass pass.
UPDATE cards SET rules_text=replace(replace(replace(replace(replace(replace(replace(replace(replace(rules_text,'ศัตรู','ฝ่ายตรงข้าม'),'คู่ต่อสู้','ฝ่ายตรงข้าม'),'ฝั่งเรา','ฝ่ายเรา'),'ฟื้น HP','ฟื้นฟู HP'),'ดาเมจ','ความเสียหาย'),'แล้วลงสุสาน','แล้วส่งลงสุสาน'),'ส่งลงสุสาน',chr(1)),'ลงสุสาน','ถูกส่งลงสุสาน'),chr(1),'ส่งลงสุสาน') WHERE character_id NOT IN ('1GOKU-015','1GOKU-040','ASUNA-015','BABY-015','BACKJI-015','BADGUY-015','BADGUY-040','BAM-015','BAMMIE-015','BOBO-015','CHAEM-015','CUTIE-015','DNMAN-015','EVO-001','FOLLOW-YOU-015','FOLLOW-YOU-040','FOLLOW-YOU-070','FUS-001','GOD-WA-015','I-M-GRAPE-015','JAOJAY-015','LALAPING-015','LALAPING-040','LALAPING-070','LEON-S-KENNEDY-015','LINLADA-015','LORDNAM-015','LUCKY-015','MELON-015','MIKI-015','MON-015','NONG-TAENGMO-015','NORMAN-015','NORMAN-040','OUFILLING-015','PIKACHU-015','PK-015','PKXCY-015','POINT-015','SATOSHI-015','SATOSHI-040','SATOSHI-070','SKYMOON-015','SKYRA-015','SMILE-015','SOMYES-015','SPL-001','SPL-002','SPL-003','SPL-004','SPL-005','SPL-006','SPL-007','SPL-008','SPL-009','SPL-010','TAN-015','TEE-015','TEE-040','THAI26-015','THAI32-015','THOMAS-015','TRP-001','TRP-002','TRP-003','TRP-004','TRP-005','TRP-006','TRP-007','TRP-008','TRP-009','TRP-010','WENDYWENDIE-015','ZEESKY-015') AND rules_text ~ '(ศัตรู|คู่ต่อสู้|ฝั่งเรา|ฟื้น HP|ดาเมจ|ลงสุสาน)';
UPDATE card_effects SET description=replace(replace(replace(replace(replace(replace(replace(replace(replace(description,'ศัตรู','ฝ่ายตรงข้าม'),'คู่ต่อสู้','ฝ่ายตรงข้าม'),'ฝั่งเรา','ฝ่ายเรา'),'ฟื้น HP','ฟื้นฟู HP'),'ดาเมจ','ความเสียหาย'),'แล้วลงสุสาน','แล้วส่งลงสุสาน'),'ส่งลงสุสาน',chr(1)),'ลงสุสาน','ถูกส่งลงสุสาน'),chr(1),'ส่งลงสุสาน') WHERE card_id NOT IN (SELECT id FROM cards WHERE character_id IN ('1GOKU-015','1GOKU-040','ASUNA-015','BABY-015','BACKJI-015','BADGUY-015','BADGUY-040','BAM-015','BAMMIE-015','BOBO-015','CHAEM-015','CUTIE-015','DNMAN-015','EVO-001','FOLLOW-YOU-015','FOLLOW-YOU-040','FOLLOW-YOU-070','FUS-001','GOD-WA-015','I-M-GRAPE-015','JAOJAY-015','LALAPING-015','LALAPING-040','LALAPING-070','LEON-S-KENNEDY-015','LINLADA-015','LORDNAM-015','LUCKY-015','MELON-015','MIKI-015','MON-015','NONG-TAENGMO-015','NORMAN-015','NORMAN-040','OUFILLING-015','PIKACHU-015','PK-015','PKXCY-015','POINT-015','SATOSHI-015','SATOSHI-040','SATOSHI-070','SKYMOON-015','SKYRA-015','SMILE-015','SOMYES-015','SPL-001','SPL-002','SPL-003','SPL-004','SPL-005','SPL-006','SPL-007','SPL-008','SPL-009','SPL-010','TAN-015','TEE-015','TEE-040','THAI26-015','THAI32-015','THOMAS-015','TRP-001','TRP-002','TRP-003','TRP-004','TRP-005','TRP-006','TRP-007','TRP-008','TRP-009','TRP-010','WENDYWENDIE-015','ZEESKY-015')) AND description ~ '(ศัตรู|คู่ต่อสู้|ฝั่งเรา|ฟื้น HP|ดาเมจ|ลงสุสาน)';
