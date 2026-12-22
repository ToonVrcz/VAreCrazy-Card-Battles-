#!/usr/bin/env python3
"""Equip ("ติดตัว") pilot Signature cards (owner approved 2026-12-22): 5 cards for Follow You pack characters. NOT in the draw pool or shop yet
(owner: only after the balance sim passes). Writes migration 101, seed JSON and placeholder art (copy of the linked character's art)."""
import json, os, shutil
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
q = lambda s: "'" + s.replace("'", "''") + "'"
J = lambda o: json.dumps(o, ensure_ascii=False)
def eq(stat, amount): return dict(op='equip', who='ally', stat=stat, amount=amount)
P = [
 dict(id='SPL-088', key='copter', ch='COPTER-015', name='ปีกมิติ', rules='ติดตัว Copter ไว้จนกว่าจะออกจากสนาม: ATK +4 (ใช้ช่องแถวหลัง 1 ช่อง และนับเป็น Signature 1 ใบต่อเทิร์น)', ops=[eq('atk', 4)]),
 dict(id='SPL-089', key='relic-keeper', ch='RELIC-KEEPER-015', name='ผนึกศักดิ์สิทธิ์ติดกาย', rules='ติดตัว Relic Keeper ไว้จนกว่าจะออกจากสนาม: DEF +3 (ใช้ช่องแถวหลัง 1 ช่อง และนับเป็น Signature 1 ใบต่อเทิร์น)', ops=[eq('def', 3)]),
 dict(id='SPL-090', key='alpha-mother', ch='ALPHA-MOTHER-015', name='มงกุฎราตรี', rules='ติดตัว Alpha Mother ไว้จนกว่าจะออกจากสนาม: HP สูงสุด +15 (ใช้ช่องแถวหลัง 1 ช่อง และนับเป็น Signature 1 ใบต่อเทิร์น)', ops=[eq('hp', 15)]),
 dict(id='SPL-091', key='wolf-cub', ch='WOLF-CUB-015', name='ปลอกคอป่า', rules='ติดตัว Wolf Cub ไว้จนกว่าจะออกจากสนาม: ATK +2 และ DEF +2 (ใช้ช่องแถวหลัง 1 ช่อง และนับเป็น Signature 1 ใบต่อเทิร์น)', ops=[eq('atk', 2), eq('def', 2)]),
 dict(id='SPL-092', key='forest-seeker', ch='FOREST-SEEKER-015', name='เข็มทิศป่า', rules='ติดตัว Forest Seeker ไว้จนกว่าจะออกจากสนาม: ATK +2 และ HP สูงสุด +8 (ใช้ช่องแถวหลัง 1 ช่อง และนับเป็น Signature 1 ใบต่อเทิร์น)', ops=[eq('atk', 2), eq('hp', 8)]),
]
sup = lambda p: dict(kind='spell', link=p['key'], ops=p['ops'])
L = ["-- 101: equip (ติดตัว) pilot Signature cards. Data only; not in the draw pool or shop (balance first). No-op on an empty database.", "DO $mig$ BEGIN IF NOT EXISTS (SELECT 1 FROM cards WHERE character_id='SATOSHI-040') THEN RETURN; END IF;"]
for p in P:
    src, dst = f"assets/cards/{p['ch']}.jpg", f"assets/cards/{p['id']}.jpg"
    if not os.path.exists(dst): shutil.copy(src, dst)
    L.append(f"INSERT INTO media_assets(storage_path,mime) VALUES ('{dst}','image/jpeg') ON CONFLICT (storage_path) DO NOTHING;")
    L.append(f"INSERT INTO cards(character_id,name,card_type,rules_text,shop_price_points,status,support,media_id,in_draw,pack) VALUES ({q(p['id'])},{q(p['name'])},'spell',{q(p['rules'])},NULL,'published',{q(J(sup(p)))}::jsonb,(SELECT id FROM media_assets WHERE storage_path='{dst}'),false,'follow-you') ON CONFLICT (character_id) DO NOTHING;")
L.append("END $mig$;")
open('db/migrations/101_equip_pilots.up.sql', 'w').write('\n'.join(L) + '\n')
ids = ','.join(q(p['id']) for p in P)
open('db/migrations/101_equip_pilots.down.sql', 'w').write(f"DELETE FROM player_cards WHERE card_id IN ({ids});\nDELETE FROM cards WHERE character_id IN ({ids});\nDELETE FROM media_assets WHERE storage_path IN ({','.join(q('assets/cards/'+p['id']+'.jpg') for p in P)});\n")
path = 'db/seed/signature-cards.json'
d = json.load(open(path)); have = {p['id'] for p in P}
d = [x for x in d if x.get('character_id') not in have] + [dict(character_id=p['id'], name=p['name'], card_type='spell', linked_character=p['ch'], rules_text=p['rules'], shop_price_points=None, status='published', image_path=f"assets/cards/{p['id']}.jpg", support=sup(p), in_draw=False) for p in P]
json.dump(d, open(path, 'w'), ensure_ascii=False, indent=2); open(path, 'a').write('\n')
