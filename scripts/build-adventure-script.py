#!/usr/bin/env python3
"""Generates db/story/adventure.json (Adventure Mode, Region 1 + Region 2 Battle Frontier (stages 2-03..2-06; 2-01/2-02 are client-side tutorial stages) 'Beginning Land', stages 1-03..1-06; 1-01/1-02 are client-side tutorial stages).
Easy-first rule (owner 2026-12-18): every enemy is an easy bot with a PLAIN deck (Lv.15 characters only, no Spell/Trap/Fusion/Evolution). Boss = GUIDETEN."""
import json
D = json.load(open('scripts/story-deck-library-data.json'))
chars = sorted(D['chars'], key=lambda c: (c[3], c[2]))      # weakest ATK first
ids = [c[0] for c in chars if c[0] != '1GOKU-015']
def deck(lead, pool):
    cards = [lead] * 3
    for i in pool:
        if i != lead and len(cards) < 40: cards += [i] * (3 if len(cards) + 3 <= 40 else 40 - len(cards))
    return cards[:40]
weak, mid = ids[:14], ids[6:20]
duels = [
 dict(id='a1-03', enemyName='นักเดินทางหน้าใหม่', enemyCard=weak[0], deck=deck(weak[0], weak), level='easy', pays=True),
 dict(id='a1-04', enemyName='ผู้พิทักษ์หมู่บ้าน', enemyCard=weak[1], deck=deck(weak[1], weak[1:] + weak[:1]), level='easy', pays=True),
 dict(id='a1-05', enemyName='นักรบทดสอบ', enemyCard=mid[0], deck=deck(mid[0], mid), level='easy', pays=True),
 dict(id='a1-06', enemyName='GUIDETEN', enemyCard='1GOKU-015', deck=deck('1GOKU-015', weak[:13]), level='easy', pays=True, rewardCard='1GOKU-015'),
]
r2 = ['LINLADA-015', 'MELON-015', 'BACKJI-015', 'DNMAN-015', 'JAOJAY-015', 'GOD-WA-015', 'WENDYWENDIE-015']
fill2 = [i for i in ids if i not in r2 and i != 'BADGUY-015'][4:11]
pool2 = r2 + fill2
duels += [
 dict(id='a2-03', enemyName='นักล่าแห่งช่องเขา', enemyCard='LINLADA-015', deck=deck('LINLADA-015', pool2), level='easy', pays=True),
 dict(id='a2-04', enemyName='นักรบบาดเจ็บ', enemyCard='MELON-015', deck=deck('MELON-015', pool2[1:] + pool2[:1]), level='easy', pays=True),
 dict(id='a2-05', enemyName='การทดสอบนักลอบสังหาร', enemyCard='BACKJI-015', deck=deck('BACKJI-015', pool2[2:] + pool2[:2]), level='easy', pays=True),
 dict(id='a2-06', enemyName='BADGUY', enemyCard='BADGUY-015', deck=deck('BADGUY-015', pool2), level='easy', pays=True, rewardCard='BADGUY-015'),
]
sc = lambda *lines: [dict(kind='scene', lines=[dict(who='ไกด์', text=t) for t in lines])]
targets = [
 dict(id='s1-03', label='1-03 โจมตีครั้งแรก', card=weak[0], before=sc('ลองโจมตีศัตรูดูสิ ไม่ต้องรีบ'), duel='a1-03', after=sc('เก่งมาก! โจมตีได้แล้ว'), map=dict(x=40, y=60)),
 dict(id='s1-04', label='1-04 รอดให้ได้', card=weak[1], before=sc('ดูพลังชีวิตของนายด้วยนะ'), duel='a1-04', after=sc('รอดมาได้แล้ว!'), map=dict(x=58, y=48)),
 dict(id='s1-05', label='1-05 ทดสอบนักรบ', card=mid[0], before=sc('ศัตรูตีแรงขึ้นหน่อย แต่นายทำได้'), duel='a1-05', after=sc('ผ่านการทดสอบแล้ว'), map=dict(x=72, y=40)),
 dict(id='s1-06', label='1-06 ผู้พิทักษ์แรก', card='1GOKU-015', before=sc('ด่านสุดท้ายของเขตนี้ ใช้ทุกอย่างที่เรียนมาเลย'), duel='a1-06', after=sc('นายชนะผู้พิทักษ์แรกแล้ว!'), map=dict(x=86, y=24)),
]
targets2 = [
 dict(id='s2-03', label='2-03 เส้นทางนักล่า', card='LINLADA-015', before=sc('ศัตรูเริ่มเลือกเป้าหมายแล้ว ดูให้ดีว่าเขาเล็งตัวไหน'), duel='a2-03', after=sc('อ่านเกมได้ดีมาก!'), map=dict(x=40, y=60)),
 dict(id='s2-04', label='2-04 นักรบบาดเจ็บ', card='MELON-015', before=sc('ตัวที่เลือดน้อยอย่าปล่อยให้โดนตีง่าย ๆ'), duel='a2-04', after=sc('ดูแลทีมได้ดี'), map=dict(x=58, y=48)),
 dict(id='s2-05', label='2-05 บททดสอบนักลอบสังหาร', card='BACKJI-015', before=sc('นักลอบสังหารมาแล้ว ดูลำดับการโจมตีให้ดี'), duel='a2-05', after=sc('ผ่านการทดสอบ!'), map=dict(x=72, y=40)),
 dict(id='s2-06', label='2-06 ผู้ไร้ความปรานี', card='BADGUY-015', before=sc('BADGUY ตีแรงขึ้นเมื่อเป้าหมายมี HP น้อยกว่ามัน ระวังตัวที่เลือดน้อยให้ดี'), duel='a2-06', after=sc('นายชนะ BADGUY แล้ว!'), map=dict(x=86, y=24)),
]
script = dict(id='adventure', title='Adventure: The Lost World', cover='cover-wide', items=[], duels=duels,
  chapters=[dict(id='r1-beginning-land', title='เขต 1 แผ่นดินเริ่มต้น', nodes=[dict(kind='hub', prompt='เลือกด่านถัดไป', targets=targets), dict(kind='end', text='จบเขต 1')]),
  dict(id='r2-battle-frontier', title='เขต 2 ชายแดนสงคราม', nodes=[dict(kind='hub', prompt='เลือกด่านถัดไป', targets=targets2), dict(kind='end', text='จบเขต 2')])])
json.dump(script, open('db/story/adventure.json', 'w'), ensure_ascii=False, indent=1)
print([ (d['id'], len(d['deck']), len(set(d['deck']))) for d in duels])
