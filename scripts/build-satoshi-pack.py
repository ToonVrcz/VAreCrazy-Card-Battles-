#!/usr/bin/env python3
"""SATOSHI pack (owner 2027-01-01, list in the doc https://claude.ai/artifact/1nT3XWuTrGKQUr5RX6VhuC tab "แพ็ก 40 ใบ"): 40 cards = 2 existing (SATOSHI-015, SPL-029) + 38 new
(10 Lv.15 characters, 10 Signature, 8 generic spells, 6 generic traps, 4 themed Fusion). Same structure as scripts/build-lalaping-pack.py. Writes migration 113 + seed JSON.
Idempotent: seed entries are replaced by character_id; the migration is written whole. Art: assets/cards/<id>.jpg (560x547)."""
import os, json, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
q = lambda s: "'" + s.replace("'", "''") + "'"
J = lambda o: json.dumps(o, ensure_ascii=False)
EOT = 'until_end_of_turn'
def E(trigger, desc, action, target, cond=None, dur='instant', limit='none'):
    return dict(trigger=trigger, description=desc, action_text=action, target_text=target, condition_text=cond, cost_text=None, duration=dur, duration_turns=None, use_limit=limit)
PACK = 'satoshi'
def C(id, name, cls, el, icon, g, hp, atk, df, team, tier, flavor, eff): return dict(id=id + '-015', key=id.lower(), name=name, cls=cls, el=el, icon=icon, g=g, hp=hp, atk=atk, df=df, team=team, tier=tier, flavor=flavor, eff=eff)
CH = [
 C('LAMP-NURSE', 'Lamp Nurse', 'Night Nurse', 'holy', 'halo', 'female', 84, 20, 15, 'team-iron-guild', 'uncommon', 'ตะเกียงของเธอไม่เคยดับก่อนคนไข้คนสุดท้ายจะหลับ',
   E('on_summon', 'อัญเชิญ: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว (1 ครั้ง/เกม)', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ', limit='once_per_game')),
 C('PAGE-SPRITE', 'Page Sprite', 'Paper Spirit', 'alchemy', 'potion_purple', 'other', 82, 24, 13, 'team-south-wind', 'common', 'เกิดจากหน้ากระดาษที่ถูกฉีก เลยกลัวเสียงกรรไกรเป็นพิเศษ',
   E('on_summon', 'อัญเชิญ: จั่ว 1 ใบ (1 ครั้ง/เกม)', 'จั่ว 1 ใบ', 'ตัวเอง', limit='once_per_game')),
 C('EMBER-SQUIRE', 'Ember Squire', 'Flame Trainee', 'fire', 'fire', 'male', 86, 26, 11, 'team-sun', 'common', 'ฝึกดาบเพลิงทุกเช้า เผาหุ่นฝึกไปแล้วสิบสองตัว',
   E('on_attack', 'โจมตี: ATK +10 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +10', 'ตัวเอง', dur=EOT, limit='once_per_turn')),
 C('HARBOR-BOATMAN', 'Harbor Boatman', 'River Ferryman', 'water', 'water', 'male', 90, 24, 13, 'team-south-wind', 'common', 'พายเรือข้ามฟากมาสามสิบปี แพ้โยนเหรียญมาสามสิบปีเหมือนกัน',
   E('turn_start', 'เริ่มเทิร์น: ฟื้น HP 10 ให้ตัวนี้', 'ฟื้น HP 10', 'ตัวเอง')),
 C('MARKET-CAT', 'Market Cat', 'Stall Keeper', 'wind', 'wind', 'other', 76, 32, 8, 'team-wanderer', 'uncommon', 'เฝ้าแผงแทนเจ้าของได้ทั้งคืน ค่าจ้างคือปลาย่างสองตัว',
   E('on_summon', 'อัญเชิญ: ในเทิร์นนี้ ศัตรูเลือกตัวนี้เป็นเป้าเอฟเฟกต์ไม่ได้', 'ป้องกันการเลือกเป็นเป้าหมาย', 'ตัวเอง', dur=EOT)),
 C('RAIN-COURIER', 'Rain Courier', 'Medicine Runner', 'lightning', 'lightning', 'female', 78, 32, 8, 'team-lightning', 'common', 'ยิ่งฝนตกหนัก ยาของเธอยิ่งถึงมือเร็ว',
   E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัวเสีย HP 10 (1 ครั้ง/เกม)', 'HP −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', limit='once_per_game')),
 C('VINE-GOLEM', 'Vine Golem', 'Tower Guardian', 'nature', 'leaf', 'other', 92, 24, 13, 'team-north', 'uncommon', 'งอกขึ้นมาจากหอคอยในคืนเดียว และไม่เคยเหยียบดอกไม้สักดอก',
   E('turn_end', 'จบเทิร์น: ฟื้น HP 10 ให้ฝ่ายเรา 1 ตัว (1 ครั้ง/เทิร์น)', 'ฟื้น HP 10', 'ตัวละครฝ่ายเรา 1 ใบ', limit='once_per_turn')),
 C('CAVE-CUB', 'Cave Cub', 'Little Guard', 'earth', 'rock_mp', 'other', 88, 26, 12, 'team-iron-guild', 'common', 'หมวกใหญ่กว่าหัว โล่ใหญ่กว่าตัว ใจใหญ่กว่าทั้งสองอย่าง',
   E('on_attack', 'โจมตี: ATK +5 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +5', 'ตัวเอง', dur=EOT, limit='once_per_turn')),
 C('BOOK-GHOST', 'Book Ghost', 'Library Spirit', 'dark', 'moon', 'other', 80, 28, 9, 'team-moon', 'common', 'อ่านจบทั้งห้องสมุดแล้ว แต่ยังติดใจตอนจบของเล่มแรก',
   E('on_destroyed', 'ถูกทำลาย: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ')),
 C('MIRROR-SCRIBE', 'Mirror Scribe', 'Reverse Copyist', 'poison', 'drop_green', 'other', 80, 30, 9, 'team-lightning', 'uncommon', 'คัดลอกได้ทุกอย่างในโลก แต่ทุกอย่างจะกลับด้านเสมอ',
   E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัว ATK −10 ถึงจบเทิร์น (1 ครั้ง/เกม)', 'ATK −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', dur=EOT, limit='once_per_game')),
]
BYK = {c['key']: c for c in CH}
PSTAT = {'satoshi': (60, 20, 11)}   # production stats of SATOSHI-015
FUSION = [('satoshi', 'lamp-nurse'), ('mirror-scribe', 'book-ghost'), ('vine-golem', 'cave-cub'), ('rain-courier', 'harbor-boatman')]
def st(k): return PSTAT[k] if k in PSTAT else (BYK[k]['hp'], BYK[k]['atk'], BYK[k]['df'])
def fit(a, b):
    hp = max(a[0], b[0]) + min(a[0], b[0]) / 2; atk = max(a[1], b[1]) + min(a[1], b[1]) / 2; df = max(a[2], b[2]) + min(a[2], b[2]) / 2
    return (25 if hp < 120 else 20 if hp < 135 else 15, 10 if atk < 30 else 7 if atk < 38 else 5 if atk < 48 else 3, 4 if df < 10 else 2 if df < 16 else 0)

def op(o, **k): return dict(op=o, **k)
def buff(who, stat, until, **k): return op('buff', who=who, stat=stat, until=until, **k)
LPD = 'สร้างความเสียหายต่อ LP ของฝ่ายตรงข้ามโดยตรง'; REV = 'นำตัวละคร Lv.15 จากสุสานขึ้นมือ 1 ใบ'
def T(id, kind, link, name, tier, rules, *ops, trigger=None): return dict(id=id, kind=kind, link=link, name=name, tier=tier, rules=rules, ops=list(ops), **({'trigger': trigger} if trigger else {}))
NEED = lambda n: f'ต้องมี {n} Lv.15 ในสนาม: '
CARDS = [
 # ---- Signature ----
 T('SPL-106', 'spell', 'lamp-nurse', 'ตะเกียงเฝ้าไข้', 'uncommon', NEED('Lamp Nurse') + 'ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 20 และจั่ว 1 ใบ', op('heal', who='ally', amount=20), op('draw', amount=1)),
 T('SPL-107', 'spell', 'page-sprite', 'พลิกหน้าถัดไป', 'uncommon', NEED('Page Sprite') + 'จั่ว 1 ใบ และ Page Sprite ATK ขึ้นเป็นอย่างน้อย 30 จนจบเทิร์นนี้', op('draw', amount=1), buff('link', 'atk', 'turn', to=30)),
 T('SPL-108', 'spell', 'ember-squire', 'ประกายไฟลูกศิษย์', 'common', NEED('Ember Squire') + 'Ember Squire ATK +12 สำหรับการโจมตีครั้งถัดไปของเทิร์นนี้ และตัวละครฝ่ายตรงข้าม 1 ตัวเสีย HP 10', buff('link', 'atk', 'next_attack', amount=12), op('damage', who='enemy', amount=10)),
 T('TRP-086', 'trap', 'harbor-boatman', 'พายทวนน้ำ', 'common', 'เมื่อ Harbor Boatman ถูกเลือกเป็นเป้าโจมตี: ผู้โจมตี ATK −10 จนจบการต่อสู้นั้น และ Harbor Boatman ฟื้นฟู HP 10', buff('attacker', 'atk', 'battle', amount=-10), op('heal', who='link', amount=10), trigger='self_attacked'),
 T('TRP-087', 'trap', 'market-cat', 'เก้าชีวิต', 'rare', 'เมื่อ Market Cat ถูกทำลาย: ' + REV, op('revive', amount=1), trigger='self_destroyed'),
 T('SPL-109', 'spell', 'rain-courier', 'ยาด่วนกลางฝน', 'common', NEED('Rain Courier') + 'ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 15 และ' + LPD + ' 10', op('heal', who='ally', amount=15), op('damage_lp', amount=10)),
 T('TRP-088', 'trap', 'vine-golem', 'รากโอบอุ้ม', 'uncommon', 'เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้ (ต้องมี Vine Golem Lv.15 ในสนาม): ลดความเสียหายนั้น 10 และ Vine Golem ฟื้นฟู HP 10', op('reduce_battle_damage', amount=10), op('heal', who='link', amount=10), trigger='ally_battle_damage'),
 T('SPL-110', 'spell', 'cave-cub', 'คำรามตัวจิ๋ว', 'common', NEED('Cave Cub') + 'ตัวละครฝ่ายตรงข้าม 1 ตัว ATK −10 จนจบเทิร์นนี้ และ Cave Cub ATK +8 จนจบเทิร์นนี้', buff('enemy', 'atk', 'turn', amount=-10), buff('link', 'atk', 'turn', amount=8)),
 T('TRP-089', 'trap', 'book-ghost', 'จ๊ะเอ๋!', 'uncommon', 'เมื่อศัตรูเลือก Book Ghost เป็นเป้าของเอฟเฟกต์หรือเวท: ยกเลิกเอฟเฟกต์นั้น', op('negate_target'), trigger='enemy_target'),
 T('TRP-090', 'trap', 'mirror-scribe', 'ลายมือกลับด้าน', 'rare', 'เมื่อมีตัวละครฝ่ายตรงข้ามประกาศโจมตี (ต้องมี Mirror Scribe Lv.15 ในสนาม): ผู้โจมตี ATK −10 และ DEF −10 จนจบการต่อสู้นั้น', buff('attacker', 'atk', 'battle', amount=-10), buff('attacker', 'def', 'battle', amount=-10), trigger='enemy_attack'),
 # ---- generic spells ----
 T('SPL-111', 'spell', '', 'ตะเกียงทั้งคืน', 'rare', REV + ' และฟื้น LP 5', op('revive', amount=1), op('heal_lp', amount=5)),
 T('SPL-112', 'spell', '', 'ลมพัดหน้ากระดาษ', 'rare', 'เลือกตัวละครฝ่ายตรงข้าม 1 ตัว: ส่งกลับขึ้นมือของเจ้าของ', op('bounce', who='enemy')),
 T('SPL-113', 'spell', '', 'ห้านาทีสุดท้าย', 'rare', 'ตัวละครฝ่ายเรา 1 ตัว ATK +15 และ DEF +15 จนจบเทิร์นนี้', buff('ally', 'atk', 'turn', amount=15), buff('ally', 'def', 'turn', amount=15)),
 T('SPL-114', 'spell', '', 'จับชีพจร', 'uncommon', 'ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 15 และจั่ว 1 ใบ', op('heal', who='ally', amount=15), op('draw', amount=1)),
 T('SPL-115', 'spell', '', 'น้ำยารับรองไม่ระเบิด', 'uncommon', 'ตัวละครฝ่ายตรงข้าม 1 ตัวเสีย HP 15 และ DEF −10 จนจบเทิร์นนี้', op('damage', who='enemy', amount=15), buff('enemy', 'def', 'turn', amount=-10)),
 T('SPL-116', 'spell', '', 'อ่านกลับหลัง', 'uncommon', LPD + ' 10 และฟื้น LP 10', op('damage_lp', amount=10), op('heal_lp', amount=10)),
 T('SPL-117', 'spell', '', 'เปิดประตูรับคนไข้', 'common', 'ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 20 และฟื้น LP 5', op('heal', who='ally', amount=20), op('heal_lp', amount=5)),
 T('SPL-118', 'spell', '', 'ราคาเจ้าของเดิม', 'common', 'ตัวละครฝ่ายเรา 1 ตัว ATK +5 จนจบเทิร์นนี้ และจั่ว 1 ใบ', buff('ally', 'atk', 'turn', amount=5), op('draw', amount=1)),
 # ---- generic traps ----
 T('TRP-091', 'trap', '', 'คนไข้คนสุดท้าย', 'rare', 'เมื่อตัวละครฝ่ายเราถูกส่งลงสุสาน: ' + REV + ' และฟื้น LP 5', op('revive', amount=1), op('heal_lp', amount=5), trigger='ally_grave'),
 T('TRP-092', 'trap', '', 'ปิดประตูใส่โจร', 'rare', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ส่งผู้โจมตีกลับขึ้นมือของเจ้าของ การโจมตีนั้นถูกยกเลิก', op('bounce', who='attacker'), trigger='enemy_attack'),
 T('TRP-093', 'trap', '', 'เสียงหลังประตู', 'uncommon', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ATK ของมัน −10 จนจบการต่อสู้นั้น และจั่ว 1 ใบ', buff('attacker', 'atk', 'battle', amount=-10), op('draw', amount=1), trigger='enemy_attack'),
 T('TRP-094', 'trap', '', 'คันไปทั้งตัว', 'uncommon', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ผู้โจมตีเสีย HP 10 และ ATK −5 จนจบการต่อสู้นั้น', op('damage', who='attacker', amount=10), buff('attacker', 'atk', 'battle', amount=-5), trigger='enemy_attack'),
 T('TRP-095', 'trap', '', 'ผ้าพันแผลฉุกเฉิน', 'common', 'เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้: ลดความเสียหายนั้น 5 และฟื้น LP 10', op('reduce_battle_damage', amount=5), op('heal_lp', amount=10), trigger='ally_battle_damage'),
 T('TRP-096', 'trap', '', 'จับได้คาหลังคา', 'common', 'เมื่อตัวละครฝ่ายตรงข้ามประกาศโจมตี: ' + LPD + ' 10', op('damage_lp', amount=10), trigger='enemy_attack'),
]
FUS = [
 dict(id='FUS-010', name='ฟิวชั่นเวรดึก', tier='rare', flavor='หมอหนึ่งคน ตะเกียงหนึ่งดวง ไม่มีคนไข้คนไหนต้องรอจนเช้า', pair='SATOSHI + Lamp Nurse'),
 dict(id='FUS-011', name='ฟิวชั่นเงาหลังกระจก', tier='rare', flavor='คนหนึ่งเขียนกลับด้าน อีกตนอ่านกลับด้าน เลยเข้าใจกันพอดี', pair='Mirror Scribe + Book Ghost'),
 dict(id='FUS-012', name='ฟิวชั่นผู้เฝ้าป่า', tier='rare', flavor='ยักษ์ใจดีกับลูกหมีใจกล้า ป่าทั้งป่าหลับสนิท', pair='Vine Golem + Cave Cub'),
 dict(id='FUS-013', name='ฟิวชั่นส่งยาข้ามน้ำ', tier='uncommon', flavor='ทางบกเธอวิ่ง ทางน้ำเขาพาย ยาไม่เคยมาสาย', pair='Rain Courier + Harbor Boatman'),
]
FRULE = lambda f: 'ใช้กับตัวละคร 2 ใบบนมือที่ติ๊กเป็นคู่ Fusion กัน (ธีมคู่ ' + f['pair'] + '): วางซ้อนกันในช่องเดียว (ใบบน 100% ใบล่าง 50% + โบนัสคู่) ใช้ได้กับคู่ธีมของการ์ดนี้เท่านั้น โบนัสเพิ่ม HP +20 / ATK +6 / DEF +2'
FDESC = 'ใช้ได้กับคู่ตัวละครธีมของการ์ดนี้เท่านั้น (ใบล่าง 50% + โบนัสเพิ่ม HP +20 / ATK +6 / DEF +2)'
# Owner 2027-01-01: open the pack with the cards whose art is finished; these 11 wait for their pictures.
# To release them: add assets/cards/<id>.jpg, move db/pending/satoshi_pack_part2.*.sql to the next migration number, then set HOLD = set() and write only the seeds (113 is applied and must not change).
HOLD = {'SPL-118', 'TRP-091', 'TRP-092', 'TRP-093', 'TRP-094', 'TRP-095', 'TRP-096', 'FUS-010', 'FUS-011', 'FUS-012', 'FUS-013'}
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

# ---------- migration 113 ----------
L = []; L2 = []; w = L.append
w("-- SATOSHI pack (owner 2027-01-01): 10 Lv.15 characters, 10 Signature, 8 generic spells, 6 generic traps, 4 themed Fusion cards. cards.pack = satoshi groups the 40-card set (with SATOSHI-015 + SPL-029). The characters also join the pack Synergy team pack-satoshi (amounts: migration 111).")
w("-- Same prices and rules as the Follow You and LALAPING packs; the cards are also in the shared Point draw pool. Idempotent; no-op on an empty database.")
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
    w(f"INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'ทีมประจำแพ็ก' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key='pack-satoshi' WHERE c.character_id={q(c['id'])} ON CONFLICT DO NOTHING;")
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
w("UPDATE cards SET pack='satoshi' WHERE character_id IN ('SATOSHI-015','SPL-029');")
w("UPDATE cards SET in_draw=true, draw_tier='uncommon' WHERE character_id='SPL-029';")
w("END $mig$;")
open('db/migrations/113_satoshi_pack.up.sql', 'w').write('\n'.join(L) + '\n')
ids = ','.join(q(c['id']) for c in CH); oth = ','.join(q(x['id']) for x in CARDS + FUS if x['id'] not in HOLD); keys = ','.join(q(c['key']) for c in CH)
open('db/migrations/113_satoshi_pack.down.sql', 'w').write(
 f"DELETE FROM player_cards WHERE card_id IN ({ids},{oth});\n"
 f"DELETE FROM card_story_links WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_fusion_partners WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids}));\n"
 f"DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids},{oth}));\n"
 f"DELETE FROM cards WHERE character_id IN ({oth});\nDELETE FROM cards WHERE character_id IN ({ids});\nDELETE FROM evolution_chains WHERE key IN ({keys});\n"
 f"UPDATE cards SET in_draw=false, draw_tier='common' WHERE character_id='SPL-029';\nUPDATE cards SET pack=NULL WHERE pack='satoshi';\n")
if HOLD:
    os.makedirs('db/pending', exist_ok=True); h = ','.join(q(x) for x in sorted(HOLD))
    open('db/pending/satoshi_pack_part2.up.sql', 'w').write("-- SATOSHI pack, the last 11 cards (waiting for their art; NOT a migration yet).\nDO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;\n" + '\n'.join(L2) + '\nEND $mig$;\n')
    open('db/pending/satoshi_pack_part2.down.sql', 'w').write(f"DELETE FROM player_cards WHERE card_id IN ({h});\nDELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({h}));\nDELETE FROM cards WHERE character_id IN ({h});\n")
print('ok', len(CH), 'chars', len(CARDS), 'support', len(FUS), 'fusion')
