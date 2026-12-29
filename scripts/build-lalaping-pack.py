#!/usr/bin/env python3
"""LALAPING pack (owner 2026-12-24, list in the doc "LALAPING: แสงแห่งเมืองคริสตัล", tab "แพ็ค 40 ใบ"): 40 cards = 2 existing (Priest LALAPING, SPL-020) + 38 new
(10 Lv.15 characters, 10 Signature, 8 generic spells, 6 generic traps, 4 themed Fusion). Same structure as scripts/build-follow-you-pack.py. Writes migration 110 + seed JSON.
Idempotent: seed entries are replaced by character_id; the migration is written whole. Art: assets/cards/<id>.jpg (560x547)."""
import json, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
q = lambda s: "'" + s.replace("'", "''") + "'"
J = lambda o: json.dumps(o, ensure_ascii=False)
EOT = 'until_end_of_turn'
def E(trigger, desc, action, target, cond=None, dur='instant', limit='none'):
    return dict(trigger=trigger, description=desc, action_text=action, target_text=target, condition_text=cond, cost_text=None, duration=dur, duration_turns=None, use_limit=limit)
PACK = 'lalaping'
def C(id, name, cls, el, icon, g, hp, atk, df, team, tier, flavor, eff): return dict(id=id + '-015', key=id.lower(), name=name, cls=cls, el=el, icon=icon, g=g, hp=hp, atk=atk, df=df, team=team, tier=tier, flavor=flavor, eff=eff)
HEAL_DEAD = lambda: E('on_destroyed', 'ถูกทำลาย: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ')
CH = [
 C('CRYSTAL-WARDEN', 'Crystal Warden', 'Crystal Guardian', 'holy', 'halo', 'female', 88, 20, 15, 'team-iron-guild', 'uncommon', 'ผู้พิทักษ์เมืองคริสตัล โล่ของเธอไม่เคยแตกแม้คริสตัลทั้งเมืองจะมืดลง',
   E('on_summon', 'อัญเชิญ: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว (1 ครั้ง/เกม)', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ', limit='once_per_game')),
 C('LANTERN-CHILD', 'Lantern Child', 'Light Bearer', 'fire', 'fire', 'male', 70, 22, 8, 'team-lightning', 'common', 'เด็กถือโคมที่ออกไปตามหาคนหลงทางทุกคืน',
   E('turn_start', 'เริ่มเทิร์น: ฟื้น HP 10 ให้ตัวนี้', 'ฟื้น HP 10', 'ตัวเอง')),
 C('CHOIR-SISTER', 'Choir Sister', 'Hymn Singer', 'holy', 'sun', 'female', 84, 22, 13, 'team-north', 'common', 'เสียงของเธอพาดวงวิญญาณกลับสู่แสง', HEAL_DEAD()),
 C('PILGRIM', 'Pilgrim', 'Wandering Pilgrim', 'neutral', 'coin', 'male', 88, 24, 13, 'team-wanderer', 'common', 'เขาเดินทางมาไกลจนลืมว่าออกจากบ้านเมื่อใด แต่ยังจำได้ว่าเดินไปหาใคร',
   E('on_summon', 'อัญเชิญ: จั่ว 1 ใบ (1 ครั้ง/เกม)', 'จั่ว 1 ใบ', 'ตัวเอง', limit='once_per_game')),
 C('BUBBLE-SPRITE', 'Bubble Sprite', 'Water Spirit', 'water', 'water', 'other', 80, 28, 11, 'team-south-wind', 'common', 'ภูตน้ำจอมซนแห่งวิหารน้ำตก ชอบเป่าฟองใส่คนหน้าบึ้ง',
   E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัว ATK −10 ถึงจบเทิร์น (1 ครั้ง/เกม)', 'ATK −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', dur=EOT, limit='once_per_game')),
 C('FEAST-KNIGHT', 'Feast Knight', 'Banquet Knight', 'earth', 'rock_mp', 'male', 90, 26, 12, 'team-iron-guild', 'uncommon', 'อัศวินผู้เชื่อว่าไม่มีสงครามใดที่มื้อเย็นดีๆ แก้ไม่ได้',
   E('on_attack', 'โจมตี: ATK +5 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +5', 'ตัวเอง', dur=EOT, limit='once_per_turn')),
 C('SHADE-BROKER', 'Shade Broker', 'Black Market Dealer', 'poison', 'potion_purple', 'female', 80, 32, 6, 'team-south-wind', 'common', 'แม่ค้าตลาดมืด ของทุกชิ้นมีราคา และราคานั้นมักไม่ใช่เงิน',
   E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัวเสีย HP 10 (1 ครั้ง/เกม)', 'HP −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', limit='once_per_game')),
 C('FORGE-APPRENTICE', 'Forge Apprentice', 'Crystal Smith', 'nature', 'leaf', 'male', 88, 24, 12, 'team-lightning', 'uncommon', 'ศิษย์ช่างตีเหล็กในโพรงไม้ใหญ่ คริสตัลก้อนแรกของเขายังเบี้ยวอยู่เลย',
   E('on_attack', 'โจมตี: ATK +10 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +10', 'ตัวเอง', dur=EOT, limit='once_per_turn')),
 C('MIST-WALKER', 'Mist Walker', 'Restless Dead', 'dark', 'smoke', 'other', 78, 32, 8, 'team-moon', 'common', 'ผู้ที่ยังหาทางกลับไม่เจอ เดินวนอยู่ในหมอกเขียวทุกคืน',
   E('on_summon', 'อัญเชิญ: ในเทิร์นนี้ ศัตรูเลือกตัวนี้เป็นเป้าเอฟเฟกต์ไม่ได้', 'ป้องกันการเลือกเป็นเป้าหมาย', 'ตัวเอง', dur=EOT)),
 C('LOST-SOUL', 'Lost Soul', 'Gentle Spirit', 'dark', 'moon', 'other', 84, 28, 9, 'team-sun', 'uncommon', 'วิญญาณดวงน้อยที่ถือดอกไม้รอใครสักคนจำชื่อได้', HEAL_DEAD()),
]
BYK = {c['key']: c for c in CH}
PSTAT = {'lalaping': (80, 20, 15)}   # production stats of LALAPING-015
FUSION = [('lalaping', 'crystal-warden'), ('mist-walker', 'lost-soul'), ('choir-sister', 'lantern-child'), ('forge-apprentice', 'feast-knight')]
def st(k): return PSTAT[k] if k in PSTAT else (BYK[k]['hp'], BYK[k]['atk'], BYK[k]['df'])
def fit(a, b):
    hp = max(a[0], b[0]) + min(a[0], b[0]) / 2; atk = max(a[1], b[1]) + min(a[1], b[1]) / 2; df = max(a[2], b[2]) + min(a[2], b[2]) / 2
    return (25 if hp < 120 else 20 if hp < 135 else 15, 10 if atk < 30 else 7 if atk < 38 else 5 if atk < 48 else 3, 4 if df < 10 else 2 if df < 16 else 0)

def op(o, **k): return dict(op=o, **k)
def buff(who, stat, until, **k): return op('buff', who=who, stat=stat, until=until, **k)
LPD = 'สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง'; REV = 'นำตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ'
def T(id, kind, link, name, tier, rules, *ops, trigger=None): return dict(id=id, kind=kind, link=link, name=name, tier=tier, rules=rules, ops=list(ops), **({'trigger': trigger} if trigger else {}))
CARDS = [
 # ---- Signature ----
 T('SPL-093', 'spell', 'crystal-warden', 'หัวใจเมืองคริสตัล', 'uncommon', 'ต้องมี Crystal Warden Lv.15 ในสนาม: ฟื้น LP 20 และตัวละครฝ่ายเรา 1 ตัว ATK +8 จนจบเทิร์นนี้', op('heal_lp', amount=20), buff('ally', 'atk', 'turn', amount=8)),
 T('SPL-094', 'spell', 'lantern-child', 'โคมไม่มีวันดับ', 'common', 'ต้องมี Lantern Child Lv.15 ในสนาม: ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 25 และ Lantern Child DEF ขึ้นเป็นอย่างน้อย 12 จนจบเทิร์นของฝ่ายตรงข้าม', op('heal', who='ally', amount=25), buff('link', 'def', 'opp_turn', to=12)),
 T('TRP-075', 'trap', 'choir-sister', 'บทสวดส่งวิญญาณ', 'rare', 'เมื่อ Choir Sister ถูกทำลาย: ' + REV + ' และฟื้น LP 10', op('revive', amount=1), op('heal_lp', amount=10), trigger='self_destroyed'),
 T('SPL-095', 'spell', 'pilgrim', 'เส้นทางแสวงบุญ', 'uncommon', 'ต้องมี Pilgrim Lv.15 ในสนาม: จั่ว 1 ใบ และ Pilgrim ATK ขึ้นเป็นอย่างน้อย 32 จนจบเทิร์นนี้', op('draw', amount=1), buff('link', 'atk', 'turn', to=32)),
 T('TRP-076', 'trap', 'bubble-sprite', 'ฟองน้ำพันชั้น', 'common', 'เมื่อ Bubble Sprite ถูกเลือกเป็นเป้าโจมตี: ผู้โจมตี ATK −10 และ Bubble Sprite DEF ขึ้นเป็นอย่างน้อย 14 จนจบการต่อสู้นั้น', buff('attacker', 'atk', 'battle', amount=-10), buff('link', 'def', 'battle', to=14), trigger='self_attacked'),
 T('TRP-077', 'trap', 'feast-knight', 'จานใหญ่ใจนักรบ', 'uncommon', 'เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้ (ต้องมี Feast Knight Lv.15 ในสนาม): ลดความเสียหายนั้น 10 และ Feast Knight ฟื้นฟู HP 10', op('reduce_battle_damage', amount=10), op('heal', who='link', amount=10), trigger='ally_battle_damage'),
 T('TRP-078', 'trap', 'shade-broker', 'ของปลอมเกรดเอ', 'common', 'เมื่อมีตัวละครฝ่ายตรงข้ามประกาศโจมตี (ต้องมี Shade Broker Lv.15 ในสนาม): ผู้โจมตี ATK −10 และ DEF −5 จนจบการต่อสู้นั้น', buff('attacker', 'atk', 'battle', amount=-10), buff('attacker', 'def', 'battle', amount=-5), trigger='enemy_attack'),
 T('SPL-096', 'spell', 'forge-apprentice', 'ค้อนแรกของศิษย์', 'common', 'ต้องมี Forge Apprentice Lv.15 ในสนาม: Forge Apprentice ATK +12 สำหรับการโจมตีครั้งถัดไปของเทิร์นนี้ และ' + LPD + ' 10', buff('link', 'atk', 'next_attack', amount=12), op('damage_lp', amount=10)),
 T('TRP-079', 'trap', 'mist-walker', 'ก้าวในสายหมอก', 'uncommon', 'เมื่อศัตรูเลือก Mist Walker เป็นเป้าของเอฟเฟกต์หรือเวท: ยกเลิกเอฟเฟกต์นั้น', op('negate_target'), trigger='enemy_target'),
 T('SPL-097', 'spell', 'lost-soul', 'ชื่อที่ไม่ถูกลืม', 'rare', 'ต้องมี Lost Soul Lv.15 ในสนาม: ' + REV + ' และฟื้น LP 10', op('revive', amount=1), op('heal_lp', amount=10)),
 # ---- generic spells ----
 T('SPL-098', 'spell', '', 'แสงเรียกกลับบ้าน', 'rare', 'นำตัวละคร Lv.15 จากสุสานของคุณขึ้นมือ 1 ใบ', op('revive', amount=1)),
 T('SPL-099', 'spell', '', 'ประตูแสงส่งคืน', 'rare', 'เลือกตัวละครฝ่ายตรงข้าม 1 ตัว: ส่งกลับขึ้นมือของเจ้าของ', op('bounce', who='enemy')),
 T('SPL-100', 'spell', '', 'เศษคริสตัลทั้งห้า', 'uncommon', 'จั่วการ์ด 2 ใบ', op('draw', amount=2)),
 T('SPL-101', 'spell', '', 'พรใต้ต้นซากุระ', 'uncommon', 'ฟื้น LP 15 และจั่วการ์ด 1 ใบ', op('heal_lp', amount=15), op('draw', amount=1)),
 T('SPL-102', 'spell', '', 'หมอกเขียวกลืนเมือง', 'uncommon', 'ตัวละครฝ่ายตรงข้าม 1 ตัวเสีย HP 10 และ ATK −10 จนจบเทิร์นนี้', op('damage', who='enemy', amount=10), buff('enemy', 'atk', 'turn', amount=-10)),
 T('SPL-103', 'spell', '', 'รอยยิ้มของนักบวช', 'common', 'ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 25', op('heal', who='ally', amount=25)),
 T('SPL-104', 'spell', '', 'คริสตัลเปล่งประกาย', 'common', 'ตัวละครฝ่ายเรา 1 ตัว ATK +10 จนจบเทิร์นนี้', buff('ally', 'atk', 'turn', amount=10)),
 T('SPL-105', 'spell', '', 'ลำแสงพิพากษา', 'common', LPD + ' 15', op('damage_lp', amount=15)),
 # ---- generic traps ----
 T('TRP-080', 'trap', '', 'กำแพงคริสตัล', 'rare', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ส่งผู้โจมตีกลับขึ้นมือของเจ้าของ การโจมตีนั้นถูกยกเลิก', op('bounce', who='attacker'), trigger='enemy_attack'),
 T('TRP-081', 'trap', '', 'คำอธิษฐานสุดท้าย', 'rare', 'เมื่อตัวละครฝ่ายเราถูกส่งลงสุสาน: ' + REV, op('revive', amount=1), trigger='ally_grave'),
 T('TRP-082', 'trap', '', 'แสงแยงตา', 'uncommon', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ATK ของมัน −15 จนจบการต่อสู้นั้น', buff('attacker', 'atk', 'battle', amount=-15), trigger='enemy_attack'),
 T('TRP-083', 'trap', '', 'น้ำตาคริสตัล', 'uncommon', 'เมื่อตัวละครฝ่ายเราถูกส่งลงสุสาน: ตัวละครฝ่ายเราที่ HP เหลือน้อยที่สุดเมื่อเทียบกับ HP สูงสุด (ระบบเลือกให้) ฟื้นฟู HP 20', op('heal', who='ally', amount=20), trigger='ally_grave'),
 T('TRP-084', 'trap', '', 'ผ้าคลุมบิชอป', 'common', 'เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้: ลดความเสียหายนั้น 10', op('reduce_battle_damage', amount=10), trigger='ally_battle_damage'),
 T('TRP-085', 'trap', '', 'ระฆังวิหาร', 'common', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ฟื้น LP 15 และ ATK ของผู้โจมตี −5 จนจบการต่อสู้นั้น', op('heal_lp', amount=15), buff('attacker', 'atk', 'battle', amount=-5), trigger='enemy_attack'),
]
FUS = [
 dict(id='FUS-006', name='ฟิวชั่นแสงผู้พิทักษ์', tier='rare', flavor='นักบวชกับโล่ของเมือง แสงเดียวกัน', pair='LALAPING + Crystal Warden'),
 dict(id='FUS-007', name='ฟิวชั่นดวงวิญญาณสงบ', tier='rare', flavor='ผู้หลงทางสองดวงนำทางให้กันและกัน', pair='Mist Walker + Lost Soul'),
 dict(id='FUS-008', name='ฟิวชั่นบทเพลงโคมไฟ', tier='rare', flavor='เพลงหนึ่งบทกับโคมหนึ่งดวง พอจะพาทุกคนกลับบ้าน', pair='Choir Sister + Lantern Child'),
 dict(id='FUS-009', name='ฟิวชั่นเตาไฟงานเลี้ยง', tier='uncommon', flavor='เตาเดียวกันใช้ได้ทั้งตีดาบและอบขนมปัง', pair='Forge Apprentice + Feast Knight'),
]
FRULE = lambda f: 'ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ ' + f['pair'] + '): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 50% + โบนัสคู่) ใช้ได้กับคู่ธีมของการ์ดนี้เท่านั้น โบนัสเพิ่ม HP +20 / ATK +6 / DEF +2'
FDESC = 'ใช้ได้กับคู่ตัวละครธีมของการ์ดนี้เท่านั้น (ใบล่าง 50% + โบนัสเพิ่ม HP +20 / ATK +6 / DEF +2)'
# Owner 2026-12-29: open the pack with the cards whose art is finished; these 11 wait for their pictures.
# To release them: replace assets/cards/<id>.jpg, move db/pending/lalaping_pack_part2.*.sql to the next migration number, then set HOLD = set() and rerun for the seeds.
HOLD = {'SPL-105', 'TRP-080', 'TRP-081', 'TRP-082', 'TRP-083', 'TRP-084', 'TRP-085', 'FUS-006', 'FUS-007', 'FUS-008', 'FUS-009'}
def support(s):
    d = dict(kind=s['kind'], link=s['link'], ops=s['ops'])
    if s.get('trigger'): d['trigger'] = s['trigger']
    return d

# ---------- seed JSON ----------
def upsert(path, rows, key='character_id'):
    d = json.load(open(path)); ids = {r[key] for r in rows}
    d = [x for x in d if x.get(key) not in ids] + [r for r in rows if r[key] not in HOLD]
    json.dump(d, open(path, 'w'), ensure_ascii=False, indent=2); open(path, 'a').write('\n')
upsert('db/seed/toon-cards.json', [dict(character_id=c['id'], name=c['cls'], card_type='character', level=15, chain_key=c['key'], chain_name=c['name'], hp=c['hp'], atk=c['atk'], atk_icon=c['icon'],
    image_path=f"assets/cards/{c['id']}.jpg", **{'def': c['df']}, effects=[c['eff']], flavor_text=c['flavor'], **{'class': c['cls']}, element=c['el'], has_combo=False) for c in CH])
sigs = [s for s in CARDS if s['link']]; gen = [s for s in CARDS if not s['link']]
upsert('db/seed/signature-cards.json', [dict(character_id=s['id'], name=s['name'], card_type=s['kind'], linked_character=BYK[s['link']]['id'], rules_text=s['rules'], shop_price_points=300, status='published',
    image_path=f"assets/cards/{s['id']}.jpg", support=support(s), in_draw=True) for s in sigs])
upsert('db/seed/draw-cards.json', [dict(character_id=s['id'], name=s['name'], card_type=s['kind'], rules_text=s['rules'], shop_price_points=None, status='published', image_path=f"assets/cards/{s['id']}.jpg", support=support(s), in_draw=True) for s in gen])
upsert('db/seed/support-cards.json', [dict(character_id=f['id'], name=f['name'], card_type='fusion', image_path=f"assets/cards/{f['id']}.jpg",
    rules_text=FRULE(f), flavor_text=f['flavor'],
    effects=[dict(trigger='passive', description=FDESC, action_text='ซ้อนกันในช่องเดียว', target_text='ตัวละครคู่ Fusion', duration='permanent', use_limit='none')]) for f in FUS])
fp = json.load(open('db/seed/fusion-pairs.json')); have = {(x['a'], x['b']) for x in fp}
for a, b in FUSION:
    h, at, df = fit(st(a), st(b))
    for x, y in ((a, b), (b, a)):
        if (x, y) not in have: fp.append({'a': x, 'b': y, 'hp': h, 'atk': at, 'def': df}); have.add((x, y))
json.dump(fp, open('db/seed/fusion-pairs.json', 'w'), ensure_ascii=False, indent=2); open('db/seed/fusion-pairs.json', 'a').write('\n')

# ---------- migration 110 ----------
L = []; L2 = []; w = L.append
w("-- LALAPING pack (owner 2026-12-24): 10 Lv.15 characters, 10 Signature, 8 generic spells, 6 generic traps, 4 themed Fusion cards. cards.pack = lalaping groups the 40-card set (with Priest LALAPING + SPL-020).")
w("-- Same prices and rules as the Follow You pack; the cards are also in the shared Point draw pool. Idempotent; no-op on an empty database.")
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
rows = []
for a, b in FUSION:
    h, at, df = fit(st(a), st(b)); rows += [f" ({q(a)},{q(b)},{h},{at},{df})", f" ({q(b)},{q(a)},{h},{at},{df})"]
w("INSERT INTO card_fusion_partners(card_id, partner_chain_id, hp_bonus, atk_bonus, def_bonus)\nSELECT c.id, pb.id, v.h, v.a2, v.d FROM (VALUES\n" + ',\n'.join(rows) + "\n) AS v(a,b,h,a2,d)\nJOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15\nON CONFLICT (card_id, partner_chain_id) DO NOTHING;")
for s in CARDS:
    w = (L2 if s['id'] in HOLD else L).append
    w(f"INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/{s['id']}.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    price = '300' if s['link'] else 'NULL'
    w(f"INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id,in_draw,draw_tier,pack) VALUES ({q(s['id'])},{q(s['name'])},{q(s['kind'])},{q(s['rules'])},{price},'published',{q(J(support(s)))}::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/{s['id']}.jpg'),true,{q(s['tier'])},{q(PACK)}) ON CONFLICT (character_id) DO NOTHING;")
for f in FUS:
    w = (L2 if f['id'] in HOLD else L).append
    w(f"INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/{f['id']}.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    w(f"INSERT INTO cards(character_id,name,card_type,rules_text,flavor_text,status,media_id,in_draw,draw_tier,pack) VALUES ({q(f['id'])},{q(f['name'])},'fusion',{q(FRULE(f))},{q(f['flavor'])},'published',(SELECT id FROM media_assets WHERE storage_path='assets/cards/{f['id']}.jpg'),true,{q(f['tier'])},{q(PACK)}) ON CONFLICT (character_id) DO NOTHING;")
    w(f"INSERT INTO card_effects(card_id,sort_order,\"trigger\",target_text,action_text,condition_text,duration,use_limit,description)\n SELECT c.id,0,'passive','ตัวละครคู่ Fusion','ซ้อนกันในช่องเดียว',NULL,'permanent','none',{q(FDESC)} FROM cards c WHERE c.character_id={q(f['id'])} AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);")
w = L.append
w("UPDATE cards SET pack='lalaping' WHERE character_id IN ('LALAPING-015','SPL-020');")
w("UPDATE cards SET in_draw=true, draw_tier='uncommon' WHERE character_id='SPL-020';")
w("END $mig$;")
open('db/migrations/110_lalaping_pack.up.sql', 'w').write('\n'.join(L) + '\n')
ids = ','.join(q(c['id']) for c in CH); oth = ','.join(q(x['id']) for x in CARDS + FUS if x['id'] not in HOLD); keys = ','.join(q(c['key']) for c in CH)
open('db/migrations/110_lalaping_pack.down.sql', 'w').write(
 f"DELETE FROM player_cards WHERE card_id IN ({ids},{oth});\n"
 f"DELETE FROM card_story_links WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_fusion_partners WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids}));\n"
 f"DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids},{oth}));\n"
 f"DELETE FROM cards WHERE character_id IN ({oth});\nDELETE FROM cards WHERE character_id IN ({ids});\nDELETE FROM evolution_chains WHERE key IN ({keys});\n"
 f"UPDATE cards SET in_draw=false, draw_tier='common' WHERE character_id='SPL-020';\nUPDATE cards SET pack=NULL WHERE pack='lalaping';\n")
if HOLD:
    os.makedirs('db/pending', exist_ok=True); h = ','.join(q(x) for x in sorted(HOLD))
    open('db/pending/lalaping_pack_part2.up.sql', 'w').write("-- LALAPING pack, the last 11 cards (waiting for their art; NOT a migration yet).\nDO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;\n" + '\n'.join(L2) + '\nEND $mig$;\n')
    open('db/pending/lalaping_pack_part2.down.sql', 'w').write(f"DELETE FROM player_cards WHERE card_id IN ({h});\nDELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({h}));\nDELETE FROM cards WHERE character_id IN ({h});\n")
print('ok', len(CH), 'chars', len(CARDS), 'support', len(FUS), 'fusion')
