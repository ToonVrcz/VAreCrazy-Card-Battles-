#!/usr/bin/env python3
"""Builds the 6 new Lv.15 characters (Note, Lego, Melody, Nene, KK, Cat): migration 095, seed JSON, placeholder art.
Idempotent: seed JSON entries are replaced by character_id; the migration is written whole. Owner approved the table 2026-12-21.
Story enemy decks (18 rows) are produced by scripts/build-story-deck-library.py with ONLY=... and appended here."""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
q = lambda s: "'" + s.replace("'", "''") + "'"
J = lambda o: json.dumps(o, ensure_ascii=False)

EOT = 'until_end_of_turn'
def E(trigger, desc, action, target, cond=None, dur='instant', limit='none'):
    return dict(trigger=trigger, description=desc, action_text=action, target_text=target, condition_text=cond, cost_text=None, duration=dur, duration_turns=None, use_limit=limit)

# id, chain key, display name, class, element, icon, gender, HP/ATK/DEF, team, flavor, effect, draw tier
CH = [
 dict(id='NOTE-015', key='note', name='Note', cls='Gale Ranger', el='wind', icon='wind', g='male', hp=82, atk=32, df=9, team='team-lightning',
      flavor='ผมสีฟ้าพลิ้วตามลม ลูกธนูของเขาไปถึงเป้าก่อนเสียงจะตามทัน',
      eff=E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัว ATK −10 ถึงจบเทิร์น (1 ครั้ง/เกม)', 'ATK −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', dur=EOT, limit='once_per_game'), tier='uncommon'),
 dict(id='LEGO-015', key='lego', name='Lego', cls='Soldier', el='earth', icon='rock_mp', g='male', hp=88, atk=24, df=15, team='team-iron-guild',
      flavor='ทรงผมทหาร แว่นตาเรียบร้อย และวินัยที่ไม่เคยพังแม้ในสนามรบ',
      eff=E('on_destroyed', 'ถูกทำลาย: ฟื้น HP 20 ให้ฝ่ายเรา 1 ตัว', 'ฟื้น HP 20', 'ตัวละครฝ่ายเรา 1 ใบ'), tier='common'),
 dict(id='MELODY-015', key='melody', name='Melody', cls='Alchemist', el='alchemy', icon='potion_mortar', g='female', hp=80, atk=28, df=12, team='team-moon',
      flavor='ผมยาวสีเหลืองกับสูตรยาที่ฮัมเป็นเพลง ขวดไหนเดือดก็รู้ว่าถึงท่อนเด็ด',
      eff=E('on_summon', 'อัญเชิญ: ฝ่ายเรา 1 ตัว ATK +10 ถาวร (1 ครั้ง/เกม)', 'ATK +10 ถาวร', 'ตัวละครฝ่ายเรา 1 ใบ', dur='permanent', limit='once_per_game'), tier='common'),
 dict(id='NENE-015', key='nene', name='Nene', cls='Brawler', el='earth', icon='rock_mp', g='male', hp=95, atk=28, df=10, team='team-sun',
      flavor='ชุดสีส้มตัวกลมหนักแน่น ใครเข้าใกล้ก็เหมือนชนกำแพงที่ยิ้มอยู่',
      eff=E('on_attack', 'โจมตี: ATK +5 ถึงจบเทิร์น (1 ครั้ง/เทิร์น)', 'ATK +5', 'ตัวเอง', dur=EOT, limit='once_per_turn'), tier='common'),
 dict(id='KK-015', key='kk', name='KK', cls='Potion Sage', el='alchemy', icon='potion_mortar', g='male', hp=85, atk=25, df=13, team='team-north',
      flavor='หน้าง่วงผมขาว แต่ขวดยาในมือไม่เคยหลับ และสูตรลับก็ไม่เคยพลาด',
      eff=E('on_summon', 'อัญเชิญ: จั่ว 1 ใบ (1 ครั้ง/เกม)', 'จั่ว 1 ใบ', 'ตัวเอง', limit='once_per_game'), tier='common'),
 dict(id='CAT-015', key='cat', name='Cat', cls='Wind Rogue', el='wind', icon='wind', g='male', hp=78, atk=34, df=6, team='team-wanderer',
      flavor='ผมสีน้ำตาลปลิวไปกับสายลม เขาหายไปก่อนที่ใครจะทันเอ่ยชื่อ',
      eff=E('on_summon', 'อัญเชิญ: ศัตรู 1 ตัวเสีย HP 10 (1 ครั้ง/เกม)', 'HP −10', 'ตัวละครฝ่ายตรงข้าม 1 ใบ', limit='once_per_game'), tier='common'),
]
BYK = {c['key']: c for c in CH}

# Fusion (both directions, bonus fitted like migration 050) — partner stats from production
PARTNER = {'i-m-grape': (80, 21, 12), 'norman': (94, 18, 17), 'skyra': (60, 40, 2), 'miki': (85, 24, 12), 'lordnam': (85, 25, 15), 'pikachu': (85, 40, 1)}
FUSION = [('note', 'i-m-grape'), ('lego', 'norman'), ('melody', 'skyra'), ('nene', 'miki'), ('kk', 'lordnam'), ('cat', 'pikachu')]
def fit(a, b):
    hp = max(a[0], b[0]) + min(a[0], b[0]) / 2; atk = max(a[1], b[1]) + min(a[1], b[1]) / 2; df = max(a[2], b[2]) + min(a[2], b[2]) / 2
    return (25 if hp < 120 else 20 if hp < 135 else 15, 10 if atk < 30 else 7 if atk < 38 else 5 if atk < 48 else 3, 4 if df < 10 else 2 if df < 16 else 0)

# Story combos (directional: first chain receives the modifiers while the second is on its field)
S = lambda *m: [dict(stat=s, amount=a) for s, a in m]
STORY = [
 ('note', 'bam', 'ลมหนุนคมดาบ', S(('atk', 5)), 'positive'), ('bam', 'note', 'ปะทะลมแรง', S(('def', -5)), 'negative'),
 ('lego', '1goku', 'ทหารกล้าผู้ฝึกสอน', S(('hp', 10)), 'positive'), ('1goku', 'lego', 'ซ้อมหนักเกินไป', S(('atk', -5)), 'negative'),
 ('melody', 'bammie', 'สูตรยาของเพื่อนสนิท', S(('hp', 10)), 'positive'), ('bammie', 'melody', 'ปรุงยาผิดสูตร', S(('atk', 5), ('hp', -5)), 'mixed'),
 ('nene', 'nong-taengmo', 'ของกินระหว่างทาง', S(('hp', 10)), 'positive'), ('nong-taengmo', 'nene', 'แย่งอาหารกัน', S(('atk', -5)), 'negative'),
 ('kk', 'point', 'ตื่นเพราะเสียงเพลง', S(('atk', 5), ('def', -3)), 'mixed'), ('point', 'kk', 'ปลุกเท่าไรก็ไม่ตื่น', S(('atk', -5)), 'negative'),
 ('cat', 'follow-you', 'ตามติดแบบแมว ๆ', S(('atk', 5)), 'positive'), ('follow-you', 'cat', 'ถูกตามจนรำคาญ', S(('hp', -10)), 'negative'),
]

# Signature cards: 1 per character (like the existing 40)
SIG = [
 dict(id='SPL-072', key='note', kind='spell', name='ลมกรรโชกจู่โจม', rules='ต้องมี Note Lv.15 ในสนาม: ทำความเสียหาย 10 ใส่ตัวละครฝ่ายตรงข้าม 1 ตัว และ Note ATK ขึ้นเป็นอย่างน้อย 34 สำหรับการโจมตีครั้งถัดไปของเทิร์นนี้',
      ops=[dict(op='damage', who='enemy', amount=10), dict(op='buff', who='link', stat='atk', until='next_attack', to=34)]),
 dict(id='TRP-061', key='lego', kind='trap', name='แนวป้องกันเหล็กกล้า', rules='เมื่อตัวละครฝ่ายเราจะได้รับความเสียหายจากการต่อสู้: ลดลง 12 (ต้องมี Lego ในสนาม)',
      ops=[dict(op='reduce_battle_damage', amount=12)], trigger='ally_battle_damage'),
 dict(id='SPL-073', key='melody', kind='spell', name='ยาปรุงเสียงเพลง', rules='ต้องมี Melody Lv.15 ในสนาม: ตัวละครฝ่ายเรา 1 ตัว ฟื้นฟู HP 20 และ Melody DEF ขึ้นเป็นอย่างน้อย 15 จนจบเทิร์นของฝ่ายตรงข้าม',
      ops=[dict(op='heal', who='ally', amount=20), dict(op='buff', who='link', stat='def', until='opp_turn', to=15)]),
 dict(id='TRP-062', key='nene', kind='trap', name='ปะทะแล้วไม่ถอย', rules='เมื่อ Nene ถูกเลือกเป็นเป้าโจมตี: ผู้โจมตี ATK −12 จนจบการต่อสู้นั้น และ Nene DEF ขึ้นเป็นอย่างน้อย 14 จนจบการต่อสู้นั้น',
      ops=[dict(op='buff', who='attacker', stat='atk', until='battle', amount=-12), dict(op='buff', who='link', stat='def', until='battle', to=14)], trigger='self_attacked'),
 dict(id='TRP-063', key='kk', kind='trap', name='ยาปลุกตาให้ตื่น', rules='เมื่อตัวละครฝ่ายเราตัวอื่นถูกส่งลงสุสาน: KK ฟื้นฟู HP 15 และ KK ATK ขึ้นเป็นอย่างน้อย 28 จนจบเทิร์นนี้',
      ops=[dict(op='heal', who='link', amount=15), dict(op='buff', who='link', stat='atk', until='turn', to=28)], trigger='ally_grave'),
 dict(id='SPL-074', key='cat', kind='spell', name='ก้าวพริ้วสายลม', rules='ต้องมี Cat Lv.15 ในสนาม: Cat ATK ขึ้นเป็นอย่างน้อย 36 จนจบเทิร์นนี้ และ Cat DEF ขึ้นเป็นอย่างน้อย 12 จนจบเทิร์นของฝ่ายตรงข้าม',
      ops=[dict(op='buff', who='link', stat='atk', until='turn', to=36), dict(op='buff', who='link', stat='def', until='opp_turn', to=12)]),
]
def support(s):
    d = dict(kind=s['kind'], link=s['key'], ops=s['ops'])
    if s.get('trigger'): d['trigger'] = s['trigger']
    return d

# ---------- art ----------
# Character art (owner's cards, 2026-12-21) is cropped from the full card images into assets/cards/<ID>.jpg (150,335,880,1051 of 1024x1536 -> 560x547); only missing files get a placeholder.
ELC = dict(wind=(143, 227, 208), earth=(200, 146, 74), alchemy=(150, 110, 230))
def art(path, title, sub, col, size=(560, 547)):
    im = Image.new('RGB', size, (20, 14, 30)); d = ImageDraw.Draw(im)
    for y in range(size[1]):
        k = y / size[1]; d.line([(0, y), (size[0], y)], fill=tuple(int(c * (0.35 + 0.5 * (1 - k))) for c in col))
    try: f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 120); f2 = ImageDraw.ImageDraw(im).font
    except Exception: f1 = None
    d.text((size[0] // 2, size[1] // 2 - 20), title[:2].upper(), fill=(255, 244, 214), font=f1, anchor='mm')
    d.text((size[0] // 2, size[1] - 40), sub, fill=(255, 244, 214), anchor='mm')
    im.save(path, 'JPEG', quality=82)
for c in CH:
    p = f"assets/cards/{c['id']}.jpg"
    if not os.path.exists(p): art(p, c['name'], 'ภาพชั่วคราว', ELC[c['el']])
for s in SIG:
    p = f"assets/cards/{s['id']}.jpg"
    if not os.path.exists(p): art(p, s['key'], 'ภาพชั่วคราว', (150, 120, 200))

# ---------- seed JSON (client bundle) ----------
def upsert(path, rows, key):
    d = json.load(open(path)); ids = {r[key] for r in rows}
    d = [x for x in d if x.get(key) not in ids] + rows
    json.dump(d, open(path, 'w'), ensure_ascii=False, indent=2); open(path, 'a').write('\n')
upsert('db/seed/toon-cards.json', [dict(character_id=c['id'], name=c['cls'], card_type='character', level=15, chain_key=c['key'], chain_name=c['name'], hp=c['hp'], atk=c['atk'], atk_icon=c['icon'],
    image_path=f"assets/cards/{c['id']}.jpg", **{'def': c['df']}, effects=[c['eff']], flavor_text=c['flavor'], **{'class': c['cls']}, element=c['el'], has_combo=False) for c in CH], 'character_id')
fp = json.load(open('db/seed/fusion-pairs.json')); have = {(x['a'], x['b']) for x in fp}
for a, b in FUSION:
    h, at, df = fit((BYK[a]['hp'], BYK[a]['atk'], BYK[a]['df']), PARTNER[b])
    for x, y in ((a, b), (b, a)):
        if (x, y) not in have: fp.append({'a': x, 'b': y, 'hp': h, 'atk': at, 'def': df}); have.add((x, y))
json.dump(fp, open('db/seed/fusion-pairs.json', 'w'), ensure_ascii=False, indent=2); open('db/seed/fusion-pairs.json', 'a').write('\n')
sl = json.load(open('db/seed/story-links.json')); sk = {(x['a'], x['b']) for x in sl}
for a, b, n, mods, t in STORY:
    if (a, b) not in sk: sl.append(dict(a=a, b=b, name=n, mods=mods))
json.dump(sl, open('db/seed/story-links.json', 'w'), ensure_ascii=False, indent=2); open('db/seed/story-links.json', 'a').write('\n')
sg = json.load(open('db/seed/signature-cards.json')); ids = {s['id'] for s in SIG}
sg = [x for x in sg if x['character_id'] not in ids] + [dict(character_id=s['id'], name=s['name'], card_type=s['kind'], linked_character=BYK[s['key']]['id'], rules_text=s['rules'], shop_price_points=300, status='published',
     image_path=f"assets/cards/{s['id']}.jpg", support=support(s)) for s in SIG]
json.dump(sg, open('db/seed/signature-cards.json', 'w'), ensure_ascii=False, indent=2); open('db/seed/signature-cards.json', 'a').write('\n')

# ---------- deck data for the story-deck generator ----------
P = 'scripts/story-deck-library-data.json'; D = json.load(open(P))
D['chars'] = [x for x in D['chars'] if x[0] not in {c['id'] for c in CH}] + [[c['id'], c['el'], c['hp'], c['atk'], c['df']] for c in CH]
D['fusion'] = [x for x in D['fusion'] if not (x[0] in BYK or x[1] in BYK)] + [[a, b] for a, b in FUSION]
D['story'] = ' '.join(t for t in D['story'].split() if not (t.split('>')[0] in BYK)) + ' ' + ' '.join(f'{a}>{b}' for a, b, *_ in STORY if a in BYK)
for c in CH: D['sig'][c['key']] = next(s['id'] for s in SIG if s['key'] == c['key'])
json.dump(D, open(P, 'w'), ensure_ascii=False, indent=1); open(P, 'a').write('\n')
env = dict(os.environ, ONLY=','.join(c['id'] for c in CH), OUT=f'/tmp/decks6.sql')
subprocess.run([sys.executable, 'scripts/build-story-deck-library.py'], check=True, env=env)
decks_sql = open('/tmp/decks6.sql').read().split('\n', 2)[2]    # drop the 2 header comment lines

# ---------- migration 095 ----------
L = []
w = L.append
w("-- 6 new Lv.15 characters (owner 2026-12-21): NOTE, LEGO, MELODY, NENE, KK, CAT + 6 Signature cards + Fusion + Story combos + Synergy teams + Story decks.")
w("-- Elements fill the gaps (wind x2, alchemy x2, earth x2). Placeholder art (replace in the CMS). Idempotent; no-op on an empty database. Generated by scripts/build-new-chars-6.py.")
w("DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;")
for c in CH:
    w(f"INSERT INTO evolution_chains(key,name) VALUES ({q(c['key'])},{q(c['name'])}) ON CONFLICT (key) DO NOTHING;")
    w(f"INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ('class',{q(c['cls'])},{q(c['cls'])}) ON CONFLICT DO NOTHING;")
    w(f"INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ('assets/cards/{c['id']}.jpg','image/jpeg','art_only') ON CONFLICT (storage_path) DO NOTHING;")
    w(f"INSERT INTO cards(character_id,name,card_type,level,chain_id,hp,atk,def,has_combo,summon_cost,flavor_text,element_id,class_id,gender_id,media_id,status,atk_icon,in_draw,draw_tier)\n"
      f" VALUES ({q(c['id'])},{q(c['cls'])},'character',15,(SELECT id FROM evolution_chains WHERE key={q(c['key'])}),{c['hp']},{c['atk']},{c['df']},false,'{{}}'::jsonb,{q(c['flavor'])},\n"
      f" (SELECT id FROM taxonomy_values WHERE taxonomy_key='element' AND key={q(c['el'])}),(SELECT id FROM taxonomy_values WHERE taxonomy_key='class' AND key={q(c['cls'])}),\n"
      f" (SELECT id FROM taxonomy_values WHERE taxonomy_key='gender' AND key={q(c['g'])}),(SELECT id FROM media_assets WHERE storage_path='assets/cards/{c['id']}.jpg'),'published',{q(c['icon'])},true,{q(c['tier'])}) ON CONFLICT (character_id) DO NOTHING;")
    e = c['eff']
    w(f"INSERT INTO card_effects(card_id,sort_order,\"trigger\",target_text,action_text,condition_text,duration,use_limit,description)\n"
      f" SELECT c.id,0,{q(e['trigger'])},{q(e['target_text'])},{q(e['action_text'])},NULL,{q(e['duration'])},{q(e['use_limit'])},{q(e['description'])} FROM cards c WHERE c.character_id={q(c['id'])} AND NOT EXISTS (SELECT 1 FROM card_effects x WHERE x.card_id=c.id);")
    w(f"INSERT INTO card_affiliations(card_id,value_id,reason) SELECT c.id,v.id,'เจ้าของกำหนด' FROM cards c JOIN taxonomy_values v ON v.taxonomy_key='affiliation' AND v.key={q(c['team'])} WHERE c.character_id={q(c['id'])} ON CONFLICT DO NOTHING;")
w("INSERT INTO card_story_links(card_id, partner_chain_id, name, stat, amount, modifiers, story_type)\nSELECT c.id, pb.id, v.name, v.stat, v.amount, v.mods, v.stype FROM (VALUES")
w(',\n'.join(f" ({q(a)},{q(b)},{q(n)},{q(m[0]['stat'])},{m[0]['amount']},{q(J(m))}::jsonb,{q(t)})" for a, b, n, m, t in STORY))
w(") AS v(a,b,name,stat,amount,mods,stype)\nJOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15\nON CONFLICT (card_id, partner_chain_id) DO NOTHING;")
rows = []
for a, b in FUSION:
    h, at, df = fit((BYK[a]['hp'], BYK[a]['atk'], BYK[a]['df']), PARTNER[b]); rows += [f" ({q(a)},{q(b)},{h},{at},{df})", f" ({q(b)},{q(a)},{h},{at},{df})"]
w("INSERT INTO card_fusion_partners(card_id, partner_chain_id, hp_bonus, atk_bonus, def_bonus)\nSELECT c.id, pb.id, v.h, v.a2, v.d FROM (VALUES\n" + ',\n'.join(rows) + "\n) AS v(a,b,h,a2,d)\nJOIN evolution_chains pa ON pa.key=v.a JOIN evolution_chains pb ON pb.key=v.b JOIN cards c ON c.chain_id=pa.id AND c.level=15\nON CONFLICT (card_id, partner_chain_id) DO NOTHING;")
for s in SIG:
    w(f"INSERT INTO media_assets(storage_path,mime) VALUES ('assets/cards/{s['id']}.jpg','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    w(f"INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id) VALUES ({q(s['id'])},{q(s['name'])},{q(s['kind'])},{q(s['rules'])},300,'published',{q(J(support(s)))}::jsonb,(SELECT id FROM media_assets WHERE storage_path='assets/cards/{s['id']}.jpg')) ON CONFLICT (character_id) DO NOTHING;")
w("END $mig$;")
w("-- Story enemy decks (3 levels each, rules: docs/story/DECK-BUILDING-RULES.md). Runs after the characters exist.")
w(decks_sql.rstrip())
open('db/migrations/095_new_chars_6.up.sql', 'w').write('\n'.join(L) + '\n')
ids = ','.join(q(c['id']) for c in CH); sig = ','.join(q(s['id']) for s in SIG); keys = ','.join(q(c['key']) for c in CH)
open('db/migrations/095_new_chars_6.down.sql', 'w').write(
 f"DELETE FROM story_enemy_decks WHERE card_id IN ({ids});\n"
 f"DELETE FROM card_story_links WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_fusion_partners WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids})) OR partner_chain_id IN (SELECT id FROM evolution_chains WHERE key IN ({keys}));\n"
 f"DELETE FROM card_affiliations WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids}));\n"
 f"DELETE FROM card_effects WHERE card_id IN (SELECT id FROM cards WHERE character_id IN ({ids}));\n"
 f"DELETE FROM cards WHERE character_id IN ({sig});\nDELETE FROM cards WHERE character_id IN ({ids});\nDELETE FROM evolution_chains WHERE key IN ({keys});\n")
print('ok', len(L), 'statements')
