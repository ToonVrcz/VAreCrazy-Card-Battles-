#!/usr/bin/env python3
"""Follow You Collection pack (owner 2026-12-21): 40 unique cards = 2 existing (Demon Summoner, SPL-018) + 38 new
(10 Lv.15 characters, 10 Signature, 4 Fusion, 8 generic spells, 6 generic traps). Writes migration 096, seed JSON, placeholder art.
Idempotent: seed entries are replaced by character_id; migration is written whole."""
import json, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
q = lambda s: "'" + s.replace("'", "''") + "'"
J = lambda o: json.dumps(o, ensure_ascii=False)
EOT = 'until_end_of_turn'
def E(trigger, desc, action, target, cond=None, dur='instant', limit='none'):
    return dict(trigger=trigger, description=desc, action_text=action, target_text=target, condition_text=cond, cost_text=None, duration=dur, duration_turns=None, use_limit=limit)
PACK = 'follow-you'

CH = [
 dict(id='COPTER-015', key='copter', name='Copter', cls='Dimension Pilot', el='wind', icon='wind', g='male', hp=82, atk=30, df=9, team='team-wanderer', tier='uncommon',
      flavor='เขาหลุดมาจากอีกมิติเพราะเสียงเรียกของ Follow You และยังไม่เคยลืมทางกลับ',
      eff=E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัว ATK −10 ถึงจบเทิร์น (1 ครั้ง/เกม)', 'ATK −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', dur=EOT, limit='once_per_game')),
 dict(id='ALPHA-MOTHER-015', key='alpha-mother', name='Alpha Mother', cls='Shadow Matriarch', el='dark', icon='purple_flame', g='female', hp=90, atk=24, df=12, team='team-moon', tier='uncommon',
      flavor='ผู้นำฝูงเงามืดที่ปกป้องลูกของตนด้วยทุกวิถีทาง แม้ต้องเป็นศัตรูกับใครก็ตาม',
      eff=E('on_attack', 'โจมตี: ATK +10 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +10', 'ตัวเอง', dur=EOT, limit='once_per_turn')),
 dict(id='WOLF-CUB-015', key='wolf-cub', name='Wolf Cub', cls='Young Wolf', el='nature', icon='leaf', g='male', hp=70, atk=22, df=8, team='team-sun', tier='common',
      flavor='ลูกหมาป่าตัวเล็กที่ผู้เล่นพบในป่า ยังตัวสั่นแต่ไม่ยอมแพ้',
      eff=E('turn_start', 'เริ่มเทิร์น: ฟื้น HP 10 ให้ตัวนี้', 'ฟื้น HP 10', 'ตัวเอง')),
 dict(id='FOREST-SEEKER-015', key='forest-seeker', name='Forest Seeker', cls='Trail Scout', el='nature', icon='leaf', g='male', hp=88, atk=26, df=11, team='team-sun', tier='common',
      flavor='นักเดินป่าผู้ตามรอยของทั้งห้าชิ้น เขาเชื่อว่าทุกรอยเท้ามีเรื่องเล่า',
      eff=E('on_summon', 'อัญเชิญ: จั่ว 1 ใบ (1 ครั้ง/เกม)', 'จั่ว 1 ใบ', 'ตัวเอง', limit='once_per_game')),
 dict(id='RELIC-KEEPER-015', key='relic-keeper', name='Relic Keeper', cls='Relic Guardian', el='holy', icon='halo', g='female', hp=85, atk=20, df=15, team='team-north', tier='common',
      flavor='ผู้ดูแลแท่นโบราณ เธอรู้ว่าพิธีนี้ต้องใช้ใจมากกว่าของวิเศษ',
      eff=E('on_summon', 'อัญเชิญ: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว (1 ครั้ง/เกม)', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ', limit='once_per_game')),
 dict(id='DISCIPLE-015', key='disciple', name='Disciple', cls='Poison Cultist', el='poison', icon='drop_green', g='male', hp=80, atk=32, df=6, team='team-south-wind', tier='common',
      flavor='สาวกผู้ภักดีต่อ GOD WA เขาแอบหยดยาพิษลงทุกที่ที่ผ่าน',
      eff=E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัวเสีย HP 10 (1 ครั้ง/เกม)', 'HP −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', limit='once_per_game')),
 dict(id='MOONFANG-015', key='moonfang', name='Moonfang', cls='Moon Wolf', el='holy', icon='sun', g='male', hp=90, atk=28, df=11, team='team-north', tier='uncommon',
      flavor='หมาป่าเงินที่เฝ้าป่าใต้แสงจันทร์ ใครมีใจบริสุทธิ์จะได้รับการปกป้อง',
      eff=E('on_destroyed', 'ถูกทำลาย: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ')),
 dict(id='CLOAKED-COPTER-015', key='cloaked-copter', name='Cloaked Copter', cls='Cloak Phantom', el='dark', icon='moon', g='male', hp=84, atk=34, df=7, team='team-wanderer', tier='uncommon',
      flavor='เสื้อคลุมดำที่ไม่มีใครรู้ที่มา เขากลับมาพร้อมพลังที่ไม่ใช่ของเดิม',
      eff=E('on_attack', 'โจมตี: ATK +5 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +5', 'ตัวเอง', dur=EOT, limit='once_per_turn')),
 dict(id='ALPHA-HOUND-015', key='alpha-hound', name='Alpha Hound', cls='Night Hound', el='dark', icon='smoke', g='male', hp=78, atk=32, df=8, team='team-moon', tier='common',
      flavor='สุนัขล่าเงาของ Alpha Mother วิ่งเร็วจนเงาตามไม่ทัน',
      eff=E('on_summon', 'อัญเชิญ: ในเทิร์นนี้ ศัตรูเลือกตัวนี้เป็นเป้าเอฟเฟกต์ไม่ได้', 'ป้องกันการเลือกเป็นเป้าหมาย', 'ตัวเอง', dur=EOT)),
 dict(id='MAP-KEEPER-015', key='map-keeper', name='Map Keeper', cls='Cartographer', el='neutral', icon='coin', g='female', hp=88, atk=22, df=14, team='team-iron-guild', tier='common',
      flavor='ผู้เก็บแผนที่ที่ GOD WA ตามหา เธอซ่อนมันไว้ในที่ที่ไม่มีใครคิดถึง',
      eff=E('on_summon', 'อัญเชิญ: จั่ว 1 ใบ (1 ครั้ง/เกม)', 'จั่ว 1 ใบ', 'ตัวเอง', limit='once_per_game')),
]
BYK = {c['key']: c for c in CH}

S = lambda *m: [dict(stat=s, amount=a) for s, a in m]
STORY = [
 ('copter', 'follow-you', 'ข้ามมิติมาช่วย', S(('atk', 5)), 'positive'), ('follow-you', 'copter', 'ผู้เรียกที่ไว้ใจ', S(('hp', 10)), 'positive'),
 ('wolf-cub', 'follow-you', 'กลับมาหาผู้ปกป้อง', S(('hp', 10)), 'positive'), ('follow-you', 'wolf-cub', 'ร่างเดิมของตน', S(('def', 3)), 'positive'),
 ('forest-seeker', 'wolf-cub', 'ผู้ค้นพบลูกหมาป่า', S(('atk', 5)), 'positive'), ('relic-keeper', 'forest-seeker', 'ผู้ถือพิธี', S(('hp', 10)), 'positive'),
 ('alpha-mother', 'god-wa', 'สมคบคิดในเงา', S(('atk', 5)), 'positive'), ('god-wa', 'alpha-mother', 'ใช้ฝูงเป็นเครื่องมือ', S(('def', -3)), 'negative'),
 ('disciple', 'god-wa', 'สาวกผู้ภักดี', S(('atk', 5)), 'positive'), ('cloaked-copter', 'follow-you', 'ถูกคลุมด้วยมนต์', S(('def', -5)), 'negative'),
 ('map-keeper', 'god-wa', 'แผนที่ถูกแย่งชิง', S(('hp', -10)), 'negative'), ('moonfang', 'alpha-mother', 'ศัตรูเก่าใต้แสงจันทร์', S(('atk', 5), ('def', -3)), 'mixed'),
]
# Fusion pairs (both directions); partner stats from production for Follow You
PSTAT = {'follow-you': (90, 20, 14)}
FUSION = [('copter', 'follow-you'), ('wolf-cub', 'moonfang'), ('alpha-mother', 'alpha-hound'), ('forest-seeker', 'relic-keeper')]
def st(k): return PSTAT[k] if k in PSTAT else (BYK[k]['hp'], BYK[k]['atk'], BYK[k]['df'])
def fit(a, b):
    hp = max(a[0], b[0]) + min(a[0], b[0]) / 2; atk = max(a[1], b[1]) + min(a[1], b[1]) / 2; df = max(a[2], b[2]) + min(a[2], b[2]) / 2
    return (25 if hp < 120 else 20 if hp < 135 else 15, 10 if atk < 30 else 7 if atk < 38 else 5 if atk < 48 else 3, 4 if df < 10 else 2 if df < 16 else 0)

def op(o, **k): return dict(op=o, **k)
# kind, key(link chain or ''), ops, trigger
CARDS = [
 # ---- Signature (1 per new character) ----
 dict(id='SPL-075', kind='spell', link='copter', name='เปิดประตูมิติ', tier='uncommon', rules='ต้องมี Copter Lv.15 ในสนาม: จั่ว 1 ใบ และ Copter ATK ขึ้นเป็นอย่างน้อย 36 จนจบเทิร์นนี้',
      ops=[op('draw', amount=1), op('buff', who='link', stat='atk', until='turn', to=36)]),
 dict(id='TRP-064', kind='trap', link='alpha-mother', name='ราชินีไร้เงา', tier='rare', trigger='self_destroyed', rules='เมื่อ Alpha Mother ถูกทำลาย: นำตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ และฟื้น LP 10',
      ops=[op('revive', amount=1), op('heal_lp', amount=10)]),
 dict(id='SPL-076', kind='spell', link='wolf-cub', name='เสียงหอนแรก', tier='common', rules='ต้องมี Wolf Cub Lv.15 ในสนาม: ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 25 และ Wolf Cub DEF ขึ้นเป็นอย่างน้อย 12 จนจบเทิร์นของฝ่ายตรงข้าม',
      ops=[op('heal', who='ally', amount=25), op('buff', who='link', stat='def', until='opp_turn', to=12)]),
 dict(id='TRP-065', kind='trap', link='forest-seeker', name='รอยตามป่า', tier='common', trigger='self_attacked', rules='เมื่อ Forest Seeker ถูกเลือกเป็นเป้าโจมตี: ผู้โจมตี ATK −10 และ Forest Seeker DEF ขึ้นเป็นอย่างน้อย 14 จนจบการต่อสู้นั้น',
      ops=[op('buff', who='attacker', stat='atk', until='battle', amount=-10), op('buff', who='link', stat='def', until='battle', to=14)]),
 dict(id='SPL-077', kind='spell', link='relic-keeper', name='แท่นศักดิ์สิทธิ์', tier='uncommon', rules='ต้องมี Relic Keeper Lv.15 ในสนาม: ฟื้น LP 20 และตัวละครฝ่ายเรา 1 ตัว ATK +8 จนจบเทิร์นนี้',
      ops=[op('heal_lp', amount=20), op('buff', who='ally', stat='atk', until='turn', amount=8)]),
 dict(id='TRP-066', kind='trap', link='disciple', name='หมอกพิษหลอก', tier='common', trigger='enemy_attack', rules='เมื่อมีตัวละครฝ่ายตรงข้ามประกาศโจมตี (ต้องมี Disciple Lv.15 ในสนาม): ผู้โจมตี ATK −10 และ DEF −5 จนจบการต่อสู้นั้น',
      ops=[op('buff', who='attacker', stat='atk', until='battle', amount=-10), op('buff', who='attacker', stat='def', until='battle', amount=-5)]),
 dict(id='SPL-078', kind='spell', link='moonfang', name='ผนึกจันทร์เสี้ยว', tier='rare', rules='ต้องมี Moonfang Lv.15 ในสนาม: นำตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ และฟื้น LP 10',
      ops=[op('revive', amount=1), op('heal_lp', amount=10)]),
 dict(id='TRP-067', kind='trap', link='cloaked-copter', name='พิธีปกคลุม', tier='uncommon', trigger='enemy_target', rules='เมื่อศัตรูเลือก Cloaked Copter เป็นเป้าของเอฟเฟกต์หรือเวท: ยกเลิกเอฟเฟกต์นั้น',
      ops=[op('negate_target')]),
 dict(id='SPL-079', kind='spell', link='alpha-hound', name='เสียงเห่าเรียกพวก', tier='common', rules='ต้องมี Alpha Hound Lv.15 ในสนาม: Alpha Hound ATK +12 สำหรับการโจมตีครั้งถัดไปของเทิร์นนี้ และโจมตี LP ศัตรูโดยตรง 10',
      ops=[op('buff', who='link', stat='atk', until='next_attack', amount=12), op('damage_lp', amount=10)]),
 dict(id='TRP-068', kind='trap', link='map-keeper', name='แผนที่ลวง', tier='uncommon', trigger='ally_battle_damage', rules='เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้ (ต้องมี Map Keeper Lv.15 ในสนาม): ลดความเสียหายนั้น 10 และ Map Keeper ฟื้นฟู HP 10',
      ops=[op('reduce_battle_damage', amount=10), op('heal', who='link', amount=10)]),
 # ---- generic spells ----
 dict(id='SPL-080', kind='spell', link='', name='ประตูมิติเรียกกลับ', tier='rare', rules='นำตัวละคร Lv.15 จากสุสานของคุณขึ้นมือ 1 ใบ', ops=[op('revive', amount=1)]),
 dict(id='SPL-081', kind='spell', link='', name='ส่งกลับบ้าน', tier='rare', rules='เลือกตัวละครฝ่ายตรงข้าม 1 ตัว: ส่งกลับขึ้นมือของเจ้าของ', ops=[op('bounce', who='enemy')]),
 dict(id='SPL-082', kind='spell', link='', name='เสียงเรียกจากป่า', tier='uncommon', rules='จั่วการ์ด 2 ใบ', ops=[op('draw', amount=2)]),
 dict(id='SPL-083', kind='spell', link='', name='พลังสายเลือด', tier='common', rules='ตัวละครฝ่ายเรา 1 ตัว ATK +10 จนจบเทิร์นนี้', ops=[op('buff', who='ally', stat='atk', until='turn', amount=10)]),
 dict(id='SPL-084', kind='spell', link='', name='น้ำค้างศักดิ์สิทธิ์', tier='common', rules='ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 25', ops=[op('heal', who='ally', amount=25)]),
 dict(id='SPL-085', kind='spell', link='', name='ควันพิษมิติ', tier='uncommon', rules='ตัวละครฝ่ายตรงข้าม 1 ตัวเสีย HP 10 และ ATK −10 จนจบเทิร์นนี้', ops=[op('damage', who='enemy', amount=10), op('buff', who='enemy', stat='atk', until='turn', amount=-10)]),
 dict(id='SPL-086', kind='spell', link='', name='สายลมนำทาง', tier='uncommon', rules='ฟื้น LP 15 และจั่วการ์ด 1 ใบ', ops=[op('heal_lp', amount=15), op('draw', amount=1)]),
 dict(id='SPL-087', kind='spell', link='', name='คำสาปราตรี', tier='common', rules='โจมตี LP ฝ่ายตรงข้ามโดยตรง 15', ops=[op('damage_lp', amount=15)]),
 # ---- generic traps ----
 dict(id='TRP-069', kind='trap', link='', name='ประตูสะท้อน', tier='rare', trigger='enemy_attack', rules='เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ส่งผู้โจมตีกลับขึ้นมือของเจ้าของ การโจมตีนั้นถูกยกเลิก', ops=[op('bounce', who='attacker')]),
 dict(id='TRP-070', kind='trap', link='', name='วิญญาณคืนร่าง', tier='rare', trigger='ally_grave', rules='เมื่อตัวละครฝ่ายเราถูกส่งลงสุสาน: นำตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ', ops=[op('revive', amount=1)]),
 dict(id='TRP-071', kind='trap', link='', name='โล่แห่งป่า', tier='common', trigger='ally_battle_damage', rules='เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้: ลดความเสียหายนั้น 10', ops=[op('reduce_battle_damage', amount=10)]),
 dict(id='TRP-072', kind='trap', link='', name='เงาลวง', tier='uncommon', trigger='enemy_attack', rules='เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ATK ของมัน −15 จนจบการต่อสู้นั้น', ops=[op('buff', who='attacker', stat='atk', until='battle', amount=-15)]),
 dict(id='TRP-073', kind='trap', link='', name='คำปฏิญาณหมาป่า', tier='uncommon', trigger='ally_grave', rules='เมื่อตัวละครฝ่ายเราถูกส่งลงสุสาน: ตัวละครฝ่ายเราที่บาดเจ็บที่สุดฟื้นฟู HP 20', ops=[op('heal', who='ally', amount=20)]),
 dict(id='TRP-074', kind='trap', link='', name='บทเพลงปลุกใจ', tier='common', trigger='enemy_attack', rules='เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ฟื้น LP 15 และ ATK ของผู้โจมตี −5 จนจบการต่อสู้นั้น', ops=[op('heal_lp', amount=15), op('buff', who='attacker', stat='atk', until='battle', amount=-5)]),
]
FUS = [
 dict(id='FUS-002', name='ฟิวชั่นข้ามมิติ', tier='rare', flavor='เสียงเรียกและคนที่ตอบรับ รวมเป็นหนึ่งเดียว', pair='Follow You + Copter'),
 dict(id='FUS-003', name='ฟิวชั่นสายเลือดป่า', tier='rare', flavor='ลูกหมาป่ากับหมาป่าแห่งจันทร์ ใจเดียวกัน', pair='Wolf Cub + Moonfang'),
 dict(id='FUS-004', name='ฟิวชั่นฝูงเงา', tier='rare', flavor='ราชินีกับสุนัขล่าเงา ฝูงเดียวกันไม่เคยแยก', pair='Alpha Mother + Alpha Hound'),
 dict(id='FUS-005', name='ฟิวชั่นผู้ถือพิธี', tier='uncommon', flavor='ผู้ตามรอยกับผู้เฝ้าแท่น ทางเดียวกัน', pair='Forest Seeker + Relic Keeper'),
]
def support(s):
    d = dict(kind=s['kind'], link=s['link'], ops=s['ops'])
    if s.get('trigger'): d['trigger'] = s['trigger']
    return d

# ---------- art (placeholder; real art from Figma AI replaces files of the same name) ----------
ELC = dict(wind=(143, 227, 208), dark=(110, 70, 150), nature=(110, 190, 100), holy=(240, 220, 140), poison=(120, 190, 80), neutral=(190, 190, 190))
def art(path, title, col, size=(560, 547)):
    im = Image.new('RGB', size, (20, 14, 30)); d = ImageDraw.Draw(im)
    for y in range(size[1]):
        k = y / size[1]; d.line([(0, y), (size[0], y)], fill=tuple(int(c * (0.35 + 0.5 * (1 - k))) for c in col))
    d.text((size[0] // 2, size[1] // 2), title, fill=(255, 244, 214), anchor='mm'); d.text((size[0] // 2, size[1] - 30), 'ภาพชั่วคราว', fill=(255, 244, 214), anchor='mm')
    im.save(path, 'JPEG', quality=82)
def ensure(i, title, col):
    p = f'assets/cards/{i}.jpg'
    if not os.path.exists(p): art(p, title, col)
for c in CH: ensure(c['id'], c['name'], ELC[c['el']])
for s in CARDS: ensure(s['id'], s['name'], (150, 120, 200))
for f in FUS: ensure(f['id'], f['name'], (200, 150, 90))

# ---------- seed JSON ----------
def upsert(path, rows, key='character_id'):
    d = json.load(open(path)); ids = {r[key] for r in rows}
    d = [x for x in d if x.get(key) not in ids] + rows
    json.dump(d, open(path, 'w'), ensure_ascii=False, indent=2); open(path, 'a').write('\n')
upsert('db/seed/toon-cards.json', [dict(character_id=c['id'], name=c['cls'], card_type='character', level=15, chain_key=c['key'], chain_name=c['name'], hp=c['hp'], atk=c['atk'], atk_icon=c['icon'],
    image_path=f"assets/cards/{c['id']}.jpg", **{'def': c['df']}, effects=[c['eff']], flavor_text=c['flavor'], **{'class': c['cls']}, element=c['el'], has_combo=False) for c in CH])
sigs = [s for s in CARDS if s['link']]; gen = [s for s in CARDS if not s['link']]
upsert('db/seed/signature-cards.json', [dict(character_id=s['id'], name=s['name'], card_type=s['kind'], linked_character=BYK[s['link']]['id'], rules_text=s['rules'], shop_price_points=300, status='published',
    image_path=f"assets/cards/{s['id']}.jpg", support=support(s), in_draw=True) for s in sigs])
upsert('db/seed/draw-cards.json', [dict(character_id=s['id'], name=s['name'], card_type=s['kind'], rules_text=s['rules'], shop_price_points=None, status='published', image_path=f"assets/cards/{s['id']}.jpg", support=support(s), in_draw=True) for s in gen])
upsert('db/seed/support-cards.json', [dict(character_id=f['id'], name=f['name'], card_type='fusion', image_path=f"assets/cards/{f['id']}.jpg",
    rules_text=f"ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ {f['pair']}): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 30% + โบนัสคู่)", flavor_text=f['flavor'],
    effects=[dict(trigger='passive', description='ใช้ได้กับตัวละครทุกคู่ที่ติ๊กเป็นคู่ Fusion กัน ไม่มีโบนัสเพิ่มจากการ์ดนี้', action_text='ซ้อนกันในช่องเดียว', target_text='ตัวละครคู่ Fusion', duration='permanent', use_limit='none')]) for f in FUS])
fp = json.load(open('db/seed/fusion-pairs.json')); have = {(x['a'], x['b']) for x in fp}
for a, b in FUSION:
    h, at, df = fit(st(a), st(b))
    for x, y in ((a, b), (b, a)):
        if (x, y) not in have: fp.append({'a': x, 'b': y, 'hp': h, 'atk': at, 'def': df}); have.add((x, y))
json.dump(fp, open('db/seed/fusion-pairs.json', 'w'), ensure_ascii=False, indent=2); open('db/seed/fusion-pairs.json', 'a').write('\n')
sl = json.load(open('db/seed/story-links.json')); sk = {(x['a'], x['b']) for x in sl}
for a, b, n, mods, t in STORY:
    if (a, b) not in sk: sl.append(dict(a=a, b=b, name=n, mods=mods))
json.dump(sl, open('db/seed/story-links.json', 'w'), ensure_ascii=False, indent=2); open('db/seed/story-links.json', 'a').write('\n')

# ---------- migration 096 ----------
L = []; w = L.append
w("-- Follow You Collection pack (owner 2026-12-21): 10 Lv.15 characters, 10 Signature, 8 generic spells, 6 generic traps, 4 Fusion cards. cards.pack groups the 40-card set (with Demon Summoner + SPL-018).")
w("-- Coin 100 = 20 random cards of the pack (server); every card is also in the shared Point draw pool. New ops revive/bounce are engine-side. Placeholder art first. Idempotent; no-op on an empty database.")
w("ALTER TABLE cards ADD COLUMN IF NOT EXISTS pack text;")
w("DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;")
for c in CH:
    w(f"INSERT INTO evolution_chains(key,name) VALUES ({q(c['key'])},{q(c['name'])}) ON CONFLICT (key) DO NOTHING;")
    w(f"INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('class',{q(c['cls'])},{q(c['cls'])}) ON CONFLICT DO NOTHING;")
    w(f"INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ('assets/cards/{c['id']}.jpg','image/jpeg','art_only') ON CONFLICT (storage_path) DO NOTHING;")
    w(f"INSERT INTO cards(character_id,name,card_type,level,chain_id,hp,atk,def,has_combo,summon_cost,flavor_text,element_id,class_id,gender_id,media_id,status,atk_icon,in_draw,draw_tier,pack)\n"
      f" VALUES ({q(c['id'])},{q(c['cls'])},'character',15,(SELECT id FROM evolution_chains WHERE key={q(c['key'])}),{c['hp']},{c['atk']},{c['df']},false,'{{}}'::jsonb,{q(c['flavor'])},\n"
      f" (SELECT id FROM taxonomy_values WHERE taxonomy_key='element' AND key={q(c['el'])}),(SELECT id FROM taxonomy_values WHERE taxonomy_key='class' AND key={q(c['cls'])}),\n"
      f" (SELECT id FROM taxonomy_values WHERE taxonomy_key='gender' AND key={q(c['g'])}),(SELECT id FROM media_assets WHERE storage_path='assets/cards/{c['id']}.jpg'),'published',{q(c['icon'])},true,{q(c['tier'])},{q(PACK)}) ON CONFLICT (character_id) DO NOTHING;")
    e = c['eff']
    w(f"INSERT INTO card_effects(card_id,sort_order,\"trigger\",target_text,action_text,condition_text,duration,use_limit,description)\n"
      f" SELECT c.id,0,{q(e['trigger'])},{q(e['target_text'])},{q(e['action_text'])},NULL,{q(e['duration'])},{q(e['use_limit'])},{q(e['description'])} FROM cards c WHERE c.character_id={q(c['id'])} AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);")
    w(f"INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'เจ้าของกำหนด' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key={q(c['team'])} WHERE c.character_id={q(c['id'])} ON CONFLICT DO NOTHING;")
w("INSERT INTO card_story_links(card_id, partner_chain_id, name, stat, amount, modifiers, story_type)\nSELECT c.id, pb.id, v.name, v.stat, v.amount, v.mods, v.stype FROM (VALUES")
w(',\n'.join(f" ({q(a)},{q(b)},{q(n)},{q(m[0]['stat'])},{m[0]['amount']},{q(J(m))}::jsonb,{q(t)})" for a, b, n, m, t in STORY))
w(") AS v(a,b,name,stat,amount,mods,stype)\nJOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15\nON CONFLICT (card_id, partner_chain_id) DO NOTHING;")
rows = []
for a, b in FUSION:
    h, at, df = fit(st(a), st(b)); rows += [f" ({q(a)},{q(b)},{h},{at},{df})", f" ({q(b)},{q(a)},{h},{at},{df})"]
w("INSERT INTO card_fusion_partners(card_id, partner_chain_id, hp_bonus, atk_bonus, def_bonus)\nSELECT c.id, pb.id, v.h, v.a2, v.d FROM (VALUES\n" + ',\n'.join(rows) + "\n) AS v(a,b,h,a2,d)\nJOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15\nON CONFLICT (card_id, partner_chain_id) DO NOTHING;")
for s in CARDS:
    w(f"INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/{s['id']}.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    price = '300' if s['link'] else 'NULL'
    w(f"INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id,in_draw,draw_tier,pack) VALUES ({q(s['id'])},{q(s['name'])},{q(s['kind'])},{q(s['rules'])},{price},'published',{q(J(support(s)))}::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/{s['id']}.jpg'),true,{q(s['tier'])},{q(PACK)}) ON CONFLICT (character_id) DO NOTHING;")
for f in FUS:
    w(f"INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/{f['id']}.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    w(f"INSERT INTO cards(character_id,name,card_type,rules_text,flavor_text,status,media_id,in_draw,draw_tier,pack) VALUES ({q(f['id'])},{q(f['name'])},'fusion',{q('ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ ' + f['pair'] + '): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 30% + โบนัสคู่)')},{q(f['flavor'])},'published',(SELECT id FROM media_assets WHERE storage_path='assets/cards/{f['id']}.jpg'),true,{q(f['tier'])},{q(PACK)}) ON CONFLICT (character_id) DO NOTHING;")
    w(f"INSERT INTO card_effects(card_id,sort_order,\"trigger\",target_text,action_text,condition_text,duration,use_limit,description)\n SELECT c.id,0,'passive','ตัวละครคู่ Fusion','ซ้อนกันในช่องเดียว',NULL,'permanent','none','ใช้ได้กับตัวละครทุกคู่ที่ติ๊กเป็นคู่ Fusion กัน ไม่มีโบนัสเพิ่มจากการ์ดนี้' FROM cards c WHERE c.character_id={q(f['id'])} AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);")
w("UPDATE cards SET pack='follow-you' WHERE character_id IN ('FOLLOW-YOU-015','SPL-018');")
w("UPDATE cards SET in_draw=true, draw_tier='uncommon' WHERE character_id='SPL-018';")
w("END $mig$;")
open('db/migrations/096_follow_you_pack.up.sql', 'w').write('\n'.join(L) + '\n')
ids = ','.join(q(c['id']) for c in CH); oth = ','.join(q(x['id']) for x in CARDS + FUS); keys = ','.join(q(c['key']) for c in CH)
open('db/migrations/096_follow_you_pack.down.sql', 'w').write(
 f"DELETE FROM player_cards WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids},{oth}));\n"
 f"DELETE FROM card_story_links WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_fusion_partners WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids}));\n"
 f"DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids},{oth}));\n"
 f"DELETE FROM cards WHERE character_id IN ({oth});\nDELETE FROM cards WHERE character_id IN ({ids});\nDELETE FROM evolution_chains WHERE key IN ({keys});\n"
 f"UPDATE cards SET in_draw=false WHERE character_id='SPL-018';\nALTER TABLE cards DROP COLUMN IF EXISTS pack;\n")
print('ok', len(CH), 'chars', len(CARDS), 'support', len(FUS), 'fusion')
