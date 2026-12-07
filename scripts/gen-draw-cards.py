#!/usr/bin/env python3
"""Generates the 40 random-draw Spell/Trap cards (owner request 2026-12-08: 20 spells SPL-052..071 + 20 traps TRP-037..056, obtained by spending Point on a random draw).
Outputs db/seed/draw-cards.json + db/seed/draw-cards.sql + db/migrations/052_draw_cards.up.sql + placeholder art in assets/cards/. Generic cards: support.link = '' (usable in any deck), not sold in the shop (shop_price_points NULL), cards.in_draw = true. Replace the art in the CMS."""
import json, math, os
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = '/usr/share/fonts/opentype/tlwg/Loma-Bold.otf'; FR = '/usr/share/fonts/opentype/tlwg/Loma.otf'
q = lambda s: s.replace("'", "''")
ORANGE, BLUE, GREEN, RED, PINK, TEAL, VIOLET = (235, 140, 50), (70, 140, 235), (70, 190, 110), (225, 70, 70), (230, 110, 170), (60, 190, 190), (150, 100, 220)
TURN = 'จนจบเทิร์นนี้'
def spell(n, name, txt, ops, col): return (f'SPL-{n:03d}', name, 'spell', 'ใช้ในเฟสหลัก\n' + txt, {'kind': 'spell', 'link': '', 'ops': ops}, col)
def trap(n, name, txt, trig, ops, col, **k): return (f'TRP-{n:03d}', name, 'trap', txt, {'kind': 'trap', 'link': '', 'ops': ops, 'trigger': trig, **k}, col)
B = lambda who, stat, amt, until: {'op': 'buff', 'who': who, 'stat': stat, 'amount': amt, 'until': until}
cards = [
 spell(52, 'พลังระเบิด', 'เลือกตัวละครฝั่งเรา 1 ตัว: ATK +15 ' + TURN, [B('ally', 'atk', 15, 'turn')], ORANGE),
 spell(53, 'ดาบวิญญาณ', 'เลือกตัวละครฝั่งเรา 1 ตัว: ATK +25 สำหรับการโจมตีครั้งถัดไปของมันเทิร์นนี้', [B('ally', 'atk', 25, 'next_attack')], ORANGE),
 spell(54, 'โล่เหล็กกล้า', 'เลือกตัวละครฝั่งเรา 1 ตัว: DEF +10 จนจบเทิร์นของศัตรู', [B('ally', 'def', 10, 'opp_turn')], BLUE),
 spell(55, 'ปราการศักดิ์สิทธิ์', 'เลือกตัวละครฝั่งเรา 1 ตัว: DEF +15 ' + TURN, [B('ally', 'def', 15, 'turn')], BLUE),
 spell(56, 'สองแรงรวม', 'เลือกตัวละครฝั่งเรา 1 ตัว: ATK +10 และ DEF +10 ' + TURN, [B('ally', 'atk', 10, 'turn'), B('ally', 'def', 10, 'turn')], VIOLET),
 spell(57, 'ละอองฟื้นฟู', 'เลือกตัวละครฝั่งเรา 1 ตัว: ฟื้น HP 20', [{'op': 'heal', 'who': 'ally', 'amount': 20}], GREEN),
 spell(58, 'น้ำพุบำบัด', 'เลือกตัวละครฝั่งเรา 1 ตัว: ฟื้น HP 35', [{'op': 'heal', 'who': 'ally', 'amount': 35}], GREEN),
 spell(59, 'พรแห่งชีวิต', 'เลือกตัวละครฝั่งเรา 1 ตัว: ฟื้น HP 50', [{'op': 'heal', 'who': 'ally', 'amount': 50}], GREEN),
 spell(60, 'ลูกศรเพลิง', 'เลือกตัวละครศัตรู 1 ตัว: สร้างความเสียหาย 20', [{'op': 'damage', 'who': 'enemy', 'amount': 20}], RED),
 spell(61, 'สายฟ้าฟาด', 'เลือกตัวละครศัตรู 1 ตัว: สร้างความเสียหาย 35', [{'op': 'damage', 'who': 'enemy', 'amount': 35}], RED),
 spell(62, 'ทัณฑ์สวรรค์', 'เลือกตัวละครศัตรู 1 ตัว: สร้างความเสียหาย 50', [{'op': 'damage', 'who': 'enemy', 'amount': 50}], RED),
 spell(63, 'ตาสว่าง', 'จั่วการ์ด 1 ใบ', [{'op': 'draw', 'amount': 1}], TEAL),
 spell(64, 'คลังความรู้', 'จั่วการ์ด 2 ใบ', [{'op': 'draw', 'amount': 2}], TEAL),
 spell(65, 'ลมหายใจใหม่', 'ฟื้น LP ของคุณ 15 (ไม่เกิน LP เริ่มต้น)', [{'op': 'heal_lp', 'amount': 15}], PINK),
 spell(66, 'น้ำตาแห่งนางฟ้า', 'ฟื้น LP ของคุณ 30 (ไม่เกิน LP เริ่มต้น)', [{'op': 'heal_lp', 'amount': 30}], PINK),
 spell(67, 'เข็มลอบแทง', 'สร้างความเสียหายต่อ LP ของศัตรูโดยตรง 10', [{'op': 'damage_lp', 'amount': 10}], PINK),
 spell(68, 'คมดาบล้ำลึก', 'สร้างความเสียหายต่อ LP ของศัตรูโดยตรง 25', [{'op': 'damage_lp', 'amount': 25}], PINK),
 spell(69, 'ดูดกลืนพลัง', 'เลือกตัวละครศัตรู 1 ตัว: สร้างความเสียหาย 25 และฟื้น LP ของคุณ 10', [{'op': 'damage', 'who': 'enemy', 'amount': 25}, {'op': 'heal_lp', 'amount': 10}], RED),
 spell(70, 'คำสาปอ่อนแรง', 'เลือกตัวละครศัตรู 1 ตัว: ATK −15 ' + TURN, [B('enemy', 'atk', -15, 'turn')], VIOLET),
 spell(71, 'เกราะแตกร้าว', 'เลือกตัวละครศัตรู 1 ตัว: DEF −15 ' + TURN, [B('enemy', 'def', -15, 'turn')], VIOLET),
 trap(37, 'เสียงเตือนภัย', 'เมื่อตัวละครศัตรูประกาศโจมตี: ATK ของมัน −10 จนจบการต่อสู้นั้น', 'enemy_attack', [B('attacker', 'atk', -10, 'battle')], ORANGE),
 trap(38, 'หมอกพรางตา', 'เมื่อตัวละครศัตรูประกาศโจมตี: ATK ของมัน −20 จนจบการต่อสู้นั้น', 'enemy_attack', [B('attacker', 'atk', -20, 'battle')], BLUE),
 trap(39, 'พื้นลื่น', 'เมื่อตัวละครศัตรูประกาศโจมตี: DEF ของมัน −10 จนจบการต่อสู้นั้น (โดนสวนกลับแรงขึ้น)', 'enemy_attack', [B('attacker', 'def', -10, 'battle')], TEAL),
 trap(40, 'ตั้งรับมั่น', 'เมื่อตัวละครฝั่งเราถูกเลือกเป็นเป้าโจมตี: DEF ของมัน +10 จนจบการต่อสู้นั้น', 'self_attacked', [B('victim', 'def', 10, 'battle')], BLUE),
 trap(41, 'ลุกขึ้นสู้', 'เมื่อตัวละครฝั่งเราถูกเลือกเป็นเป้าโจมตี: ATK ของมัน +15 จนจบการต่อสู้นั้น (สวนกลับแรงขึ้น)', 'self_attacked', [B('victim', 'atk', 15, 'battle')], ORANGE),
 trap(42, 'ก้าวหลบ', 'เมื่อตัวละครฝั่งเราถูกเลือกเป็นเป้าโจมตี: ผู้โจมตีต้องเลือกเป้าหมายใหม่ (ถ้าฝั่งเรามีตัวอื่น)', 'self_attacked', [{'op': 'redirect_attack'}], TEAL),
 trap(43, 'ตอบโต้ทันควัน', 'เมื่อตัวละครฝั่งเราถูกเลือกเป็นเป้าโจมตี: ATK ผู้โจมตี −10 และ ATK ของมัน +10 จนจบการต่อสู้นั้น', 'self_attacked', [B('attacker', 'atk', -10, 'battle'), B('victim', 'atk', 10, 'battle')], RED),
 trap(44, 'เกราะซับแรง', 'เมื่อตัวละครฝั่งเราจะได้รับความเสียหายจากการต่อสู้: ลดลง 10', 'ally_battle_damage', [{'op': 'reduce_battle_damage', 'amount': 10}], BLUE),
 trap(45, 'กำแพงสะท้านฟ้า', 'เมื่อตัวละครฝั่งเราจะได้รับความเสียหายจากการต่อสู้: ลดลง 20', 'ally_battle_damage', [{'op': 'reduce_battle_damage', 'amount': 20}], BLUE),
 trap(46, 'วิญญาณปลอบใจ', 'เมื่อตัวละครฝั่งเรา 1 ตัวลงสุสาน: ตัวละครฝั่งเราที่เลือดน้อยที่สุดฟื้น HP 15', 'ally_grave', [{'op': 'heal', 'who': 'ally', 'amount': 15}], GREEN),
 trap(47, 'ปณิธานล้างแค้น', 'เมื่อตัวละครฝั่งเรา 1 ตัวลงสุสาน: ตัวละครฝั่งเราที่เลือดน้อยที่สุด ATK +10 ' + TURN, 'ally_grave', [B('ally', 'atk', 10, 'turn')], RED),
 trap(48, 'ผู้สืบทอด', 'เมื่อตัวละครฝั่งเราถูกทำลายและลงสุสาน: ตัวละครฝั่งเราตัวอื่นที่เลือดน้อยที่สุดฟื้น HP 20', 'self_destroyed', [{'op': 'heal', 'who': 'other_ally', 'amount': 20}], GREEN),
 trap(49, 'ส่งต่อความแค้น', 'เมื่อตัวละครฝั่งเราถูกทำลายและลงสุสาน: ตัวละครฝั่งเราตัวอื่นที่เลือดน้อยที่สุด ATK +10 ' + TURN, 'self_destroyed', [B('other_ally', 'atk', 10, 'turn')], ORANGE),
 trap(50, 'ชัยชนะหวานฉ่ำ', 'เมื่อตัวละครฝั่งเราทำลายตัวละครศัตรูด้วยการโจมตี: ตัวละครนั้นฟื้น HP 15', 'kill_by_attack', [{'op': 'heal', 'who': 'link', 'amount': 15}], GREEN),
 trap(51, 'เลือดนักล่า', 'เมื่อตัวละครฝั่งเราทำลายตัวละครศัตรูด้วยการโจมตี: ตัวละครนั้น ATK +10 ' + TURN, 'kill_by_attack', [B('link', 'atk', 10, 'turn')], ORANGE),
 trap(52, 'จังหวะทอง', 'เมื่อตัวละครฝั่งเราประกาศโจมตี: ATK ของมัน +10 สำหรับการโจมตีนั้น', 'own_attack', [B('link', 'atk', 10, 'battle')], ORANGE),
 trap(53, 'ฟาดฟันสุดแรง', 'เมื่อตัวละครฝั่งเราประกาศโจมตี: ATK ของมัน +15 สำหรับการโจมตีนั้น', 'own_attack', [B('link', 'atk', 15, 'battle')], RED),
 trap(54, 'ปาฏิหาริย์', 'เมื่อตัวละครฝั่งเราจะถูกทำลายด้วยเอฟเฟกต์ของศัตรู: ป้องกันการทำลาย ตัวละครเหลือ HP 1', 'effect_destroy', [{'op': 'survive_at_1'}], PINK),
 trap(55, 'ม่านพลังป้องกัน', 'เมื่อเอฟเฟกต์ของศัตรูเลือกตัวละครฝั่งเราเป็นเป้าหมาย: ยกเลิกผลต่อตัวละครนั้น', 'enemy_target', [{'op': 'negate_target'}], VIOLET),
 trap(56, 'เกราะต้านเวท', 'เมื่อเวทมนตร์ของศัตรูเลือกตัวละครฝั่งเราเป็นเป้าหมาย: ลดตัวเลขความเสียหาย/ผลลง 10', 'enemy_target', [{'op': 'reduce_numeric', 'amount': 10}], VIOLET, source='spell'),
]
assert len(cards) == 40 and sum(c[2] == 'spell' for c in cards) == 20 and len({c[1] for c in cards}) == 40
existing = set()
for f in ['toon-cards', 'support-cards', 'spell-cards', 'trap-cards', 'signature-cards', 'signature-cards-b', 'counter-trap', 'element-cards']:
    for c in json.load(open(f'{R}/db/seed/{f}.json', encoding='utf8')): existing.add(c['name'])
assert not (existing & {c[1] for c in cards}), existing & {c[1] for c in cards}

def art(path, name, kind, acc):
    W, H = 700, 770; top, bot = ((38, 70, 160), (120, 60, 190)) if kind == 'spell' else ((120, 25, 45), (45, 15, 30))
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3)))
    cx, cy = W // 2, 300
    if kind == 'spell':
        pts = [(cx + (150 if i % 2 == 0 else 65) * math.cos(math.pi * i / 6 - math.pi / 2), cy + (150 if i % 2 == 0 else 65) * math.sin(math.pi * i / 6 - math.pi / 2)) for i in range(12)]
        d.polygon(pts, outline=acc, width=8)
    else:
        d.polygon([(cx - 110, cy - 130), (cx + 110, cy - 130), (cx + 110, cy + 30), (cx, cy + 150), (cx - 110, cy + 30)], outline=acc, width=8)
    d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], fill=acc)
    d.rounded_rectangle([30, 30, W - 30, H - 30], 28, outline=acc, width=4)
    big = ImageFont.truetype(F, 50); mid = ImageFont.truetype(F, 34); sm = ImageFont.truetype(FR, 26)
    d.text((W // 2, 530), name, font=big, fill='white', anchor='mm')
    d.text((W // 2, 610), 'เวทมนตร์' if kind == 'spell' else 'กับดัก', font=mid, fill=acc, anchor='mm')
    d.text((W // 2, 725), 'ภาพชั่วคราว · เปลี่ยนได้ใน CMS', font=sm, fill=(220, 220, 230), anchor='mm')
    im.save(path, quality=88)

stm = []; out = []
for cid, name, ct, txt, sup, col in cards:
    art(f'{R}/assets/cards/{cid}.jpg', name, ct, col)
    stm.append(f"INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/{cid}.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    stm.append(f"INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id,in_draw) VALUES ('{cid}','{q(name)}','{ct}','{q(txt)}',NULL,'published','{q(json.dumps(sup, ensure_ascii=False))}'::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/{cid}.jpg'),true) ON CONFLICT (character_id) DO NOTHING;")
    out.append({'character_id': cid, 'name': name, 'card_type': ct, 'rules_text': txt, 'shop_price_points': None, 'status': 'published', 'image_path': f'assets/cards/{cid}.jpg', 'support': sup, 'in_draw': True})
HEAD = '-- 40 random-draw Spell/Trap cards (20 spells SPL-052..071, 20 traps TRP-037..056). GENERATED by scripts/gen-draw-cards.py. Generic (no linked character), not sold in the shop, cards.in_draw = true. Placeholder art: replace in the CMS.'
open(f'{R}/db/seed/draw-cards.sql', 'w').write(HEAD + '\n' + '\n'.join(stm) + '\n')
json.dump(out, open(f'{R}/db/seed/draw-cards.json', 'w'), ensure_ascii=False, indent=1)
mig = [HEAD, '-- Random draw (owner 2026-12-08): spend Point on a random card from the pool (cards.in_draw). Price = game_rules.draw_price (editable in the Admin rules page).',
       'ALTER TABLE cards ADD COLUMN IF NOT EXISTS in_draw boolean NOT NULL DEFAULT false;',
       "INSERT INTO game_rules(key,label,value,status,note) VALUES ('draw_price','ราคาสุ่มการ์ดเวท/กับดัก (Point ต่อ 1 ครั้ง)','{\"points\":100}','proposed','สุ่มการ์ดใหม่ 1 ใบจากพูล 40 ใบ (เวท 20 / กับดัก 20) ใช้ Point; Claude เสนอ 100 ต่อครั้ง รอเจ้าของยืนยัน') ON CONFLICT DO NOTHING;",
       "-- Same guard as 042/044: a fresh/test database (no base cards) gets only the column + rule; production (has the character cards) gets the 40 cards.",
       "DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;"] + stm + ['END $mig$;']
open(f'{R}/db/migrations/052_draw_cards.up.sql', 'w').write('\n'.join(mig) + '\n')
open(f'{R}/db/migrations/052_draw_cards.down.sql', 'w').write("DELETE FROM player_cards WHERE card_id IN (SELECT character_id FROM cards WHERE in_draw);\nDELETE FROM cards WHERE in_draw;\nDELETE FROM media_assets WHERE (storage_path ~ '^assets/cards/(SPL-0(5[2-9]|6[0-9]|7[01])|TRP-0(3[7-9]|4[0-9]|5[0-6]))\\.jpg$') AND NOT EXISTS (SELECT 1 FROM cards WHERE media_id=media_assets.id);\nDELETE FROM game_rules WHERE key='draw_price';\nALTER TABLE cards DROP COLUMN IF EXISTS in_draw;\n")
print(len(cards), 'cards')
