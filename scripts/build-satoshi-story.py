#!/usr/bin/env python3
"""Builds db/story/satoshi.json: Story Mode "SATOSHI: คัมภีร์ที่หายไป" (owner approved the BAM script 2027-01-01, https://claude.ai/artifact/1nT3XWuTrGKQUr5RX6VhuC).
Pictures: scripts/satoshi-art-prompts.py. Edit the dialogue here; re-running overwrites the JSON."""
import json, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
N = 'ผู้บรรยาย'; S = 'SATOSHI'; B = 'BAM'; P = 'POINT'; O = 'OUFILLING'; L = 'LALAPING'
POR = {k: k.lower() for k in [S, B, P, O, L, 'ZEESKY', 'LUCKY', 'CHAEM', 'JAOJAY', 'CUTIE', 'NORMAN', 'KK']}
def sc(img, *lines): return {'kind': 'scene', 'img': img, 'lines': [{'who': w, 'text': t, **({'portrait': 'portrait-' + POR[w]} if w in POR else {})} for w, t in lines]}
ch1 = [
 sc('op-01', (N, 'บนเนินท้ายเมือง มีบ้านหลังหนึ่งจุดตะเกียงไว้ทั้งคืน')),
 sc('op-02', (S, 'ผมชื่อ SATOSHI ครับ เป็นหมอ และเป็นคนดูแลคัมภีร์รักษา'), (S, 'คัมภีร์นี้รักษาได้เกือบทุกอย่าง แต่ถ้าอ่านกลับหลัง มันก็เอาคืนได้ทุกอย่างเหมือนกัน'), (S, 'หน้าที่ของผมคือรักษาคน และไม่ให้ใครอ่านมันแบบนั้น')),
 sc('op-03', ('เสียงหลังประตู', 'หมอ...ช่วยด้วย ผมหายใจไม่ออก'), (S, 'รอเดี๋ยวครับ ผมเปิดให้'), (P, 'ขอบคุณหมอ ส่วนคัมภีร์ ฉันขอนะ'), (N, 'เสียงคนไข้เมื่อครู่เป็นเสียงที่ POINT ปลอมขึ้นมา')),
 {'kind': 'duel', 'duel': 'st-opening-point'},
 sc('op-04', (N, 'SATOSHI ยื้อคัมภีร์ไว้ได้ แต่ห้าหน้าขาดติดมือคนร้ายไป'), (B, 'เสียงดังจนคนทั้งเนินตื่นแล้ว หมออะไรเปิดประตูให้โจร'), (S, 'เขาบอกว่าหายใจไม่ออกนี่ครับ'), (B, 'แล้วถ้าคืนนี้มีคนมาบอกว่าหายใจไม่ออกอีกล่ะ'), (S, 'ผมก็เปิดครับ'), (B, '...งั้นฉันไปด้วย ปล่อยนายไปคนเดียว คัมภีร์คงหมดเล่ม')),
 sc('op-05', ('ZEESKY', 'เมื่อคืนลมพัดกระดาษเรืองแสงผ่านหน้าฉันไปห้าแผ่น ไปคนละทางเลย'), ('ZEESKY', 'แต่คนที่วิ่งหนีไป ตะโกนเรียกชื่อ OUFILLING'), (S, 'ห้าหน้า ห้าทาง งั้นเริ่มจากทางที่มีคนป่วยก่อนครับ'), (B, 'ทางไหนก็มีคนป่วยทั้งนั้นแหละ หมอ')),
]
ITEMS = [('pulse', 'หน้าชีพจร'), ('breath', 'หน้าลมหายใจ'), ('heal', 'หน้าสมานแผล'), ('antidote', 'หน้าถอนพิษ'), ('comfort', 'หน้าปลอบใจ')]
got = lambda i: (N, 'ได้' + dict(ITEMS)[i] + 'คืนแล้ว')
def target(id, item, before, after, x, y): return {'id': id, 'label': id.upper(), 'map': {'x': x, 'y': y}, 'card': id.upper() + '-015', 'before': before, 'duel': 'st-' + id, 'after': after}
targets = [
 target('lucky', 'pulse', [sc('lucky-01', (N, 'ที่ท่าเรือนี้ ใครโยนเหรียญแพ้ LUCKY ต้องเลี้ยงข้าวคนทั้งท่า')),
  sc('lucky-02', ('LUCKY', 'กระดาษปลิวมาแปะหน้าฉันเอง แบบนี้เรียกว่าโชค ไม่ใช่ขโมย'), (B, 'โชคของเธอกำลังจะหมดเดี๋ยวนี้'))],
  [sc('lucky-03', ('LUCKY', 'โชคหมดพอดีเลย เอาไปเถอะ แต่ใจฉันเต้นแรงมาก เป็นอะไรไหมหมอ'), (S, 'ปกติดีครับ คุณแค่หิว'), got('pulse'))], 18, 24),
 target('chaem', 'breath', [sc('chaem-01', (N, 'ในตลาดกลางคืน ของหายทุกชิ้นจะมาโผล่ที่แผงของ CHAEM ภายในสามวัน')),
  sc('chaem-02', ('CHAEM', 'ของหายาก ราคาพิเศษ ลดให้หมอโดยเฉพาะ'), (S, 'นั่นของผมเองครับ'), ('CHAEM', 'งั้นเป็นราคาเจ้าของเดิม แพงขึ้นอีกนิด'))],
  [sc('chaem-03', ('CHAEM', 'ขาดทุนย่อยยับ แต่ก็เอาเถอะ หมอเคยรักษาฉันโดยไม่คิดเงิน'), (B, 'นายไม่เคยคิดเงินใครเลยใช่ไหม'), (S, 'ผมลืมครับ'), got('breath'))], 48, 42),
 target('jaojay', 'heal', [sc('jaojay-01', (N, 'คืนฝนตก บนหลังคาเมืองมีเสียงฝีเท้าเบากว่าเสียงฝน')),
  sc('jaojay-02', ('JAOJAY', 'ฉันขโมยมาจากโจรอีกที ถือว่าทำความดีครึ่งหนึ่งแล้ว'), (S, 'อีกครึ่งคือคืนให้ผมครับ'))],
  [sc('jaojay-03', ('JAOJAY', 'คืนก็ได้ แล้วแผลที่แขนนี่ นับเป็นความดีอีกครึ่งได้ไหม'), (S, 'นับเป็นคนไข้ครับ ยื่นแขนมา'), got('heal'))], 18, 74),
 target('cutie', 'antidote', [sc('cutie-01', (N, 'หอคอยนี้เคยเป็นสีขาว จนเมื่อวานซืน')),
  sc('cutie-02', ('CUTIE', 'ฉันลองเอาคาถาในหน้านี้ผสมเวทของฉัน สวยมากเลย'), (S, 'ห้องคุณกลายเป็นสีเขียวทั้งห้องแล้วครับ'), ('CUTIE', 'ก็บอกว่าสวย'))],
  [sc('cutie-03', ('CUTIE', 'คืนให้ก็ได้ แต่ห้องนี้จะเขียวแบบนี้ต่อไปนะ'), (B, 'ฉันเริ่มคันแล้ว'), (S, 'หน้าถอนพิษ ได้ใช้เลยครับ'), got('antidote'))], 84, 24),
 target('norman', 'comfort', [sc('norman-01', (N, 'ชาวบ้านเล่าว่าหมีในป่าดุร้าย แต่ไม่มีใครเล่าว่าหมีเฝ้าอะไรอยู่')),
  sc('norman-02', ('NORMAN', 'คนเจ็บในป่าหลับได้เพราะหน้านี้ ข้าไม่คืน จนกว่าจะมีคนรักษาเขาแทน'), (S, 'ให้ผมดูแผลเขาก่อนนะครับ'))],
  [sc('norman-03', ('NORMAN', 'เขาหลับแล้ว ทั้งที่เจ้าไม่ได้ใช้คัมภีร์'), (S, 'เขาแค่อยากให้มีคนนั่งอยู่ข้างๆ ครับ'), ('NORMAN', 'เอาหน้านี้ไป ยังมีคนรอเจ้าอยู่'), got('comfort'))], 84, 70),
]
# Scenes on the road: played when the player returns to the map with exactly `at` pages. road-01 is the last picture of the LALAPING story.
interludes = [
 {'at': 1, 'scenes': [sc('road-01', (S, 'ขอโทษครับ ที่นี่มีผู้ใช้แสงรักษาใช่ไหม? คัมภีร์ของผมถูกฉีก และมีคนกำลังใช้หน้าที่หายไปทำสิ่งเลวร้าย'), (L, 'เข้ามาก่อนสิ! ฉันชื่อ LALAPING แล้วคุณล่ะ?'), (S, 'ผมชื่อ SATOSHI ครับ'), (L, 'ได้ครบห้าหน้าเมื่อไหร่ กลับมานะ ฉันจะช่วยซ่อมให้!'))]},
 {'at': 3, 'scenes': [sc('road-02', ('KK', 'หน้าที่ได้คืนเปื่อยหมดแล้ว เอามาแช่น้ำยาของฉันก่อน รับรองไม่ระเบิด'), (B, 'ใครถามเรื่องระเบิด'), ('KK', 'ก็เผื่ออยากรู้'))]},
]
ch1 += [{'kind': 'hub', 'prompt': 'จะไปตามหาหน้าไหนก่อนดี?', 'targets': targets, 'interludes': interludes}]
ch2 = [
 sc('c2-01', (L, 'ซ่อมได้ห้าหน้า แต่มีรอยคัดลอกอยู่ มีคนจดมันไว้แล้ว')),
 sc('c2-02', (S, 'ชาวบ้านเริ่มอ่อนแรงกันทั้งเมือง เขากำลังอ่านกลับหลัง')),
 sc('c2-03', (P, 'ฉันแค่รับจ้าง แต่ไม่รู้ว่าเขาจะเอาไปทำแบบนี้'), (B, 'รู้ตอนนี้แล้ว จะหลบหรือจะช่วย'), (P, 'ถ้าพวกนายแพ้ฉันได้ ไปหาเขาก็มีแต่ตาย ขอลองก่อน')),
 {'kind': 'duel', 'duel': 'st-point'},
 sc('c2-04', (P, 'ใต้สุสานเก่า เขาไม่ได้นอนมาหลายคืนแล้ว เสียงเขาเหมือนคนไข้จริงๆ'), (S, 'ครับ ผมก็คิดแบบนั้น')),
 sc('c2-05', (O, 'หมอทุกคนบอกว่าโรคของฉันรักษาไม่ได้ ฉันเลยต้องยืมแรงคนอื่นมาอยู่ต่อ'), (S, 'ผมยังไม่ได้บอกครับ คุณไม่เคยมาหาผม'), (O, 'สายไปแล้ว!')),
 sc('c2-06', (B, 'นายรักษา ฉันกันดาบให้ เลิกเถียงกันแค่ห้านาที'), (S, 'ครับ ห้านาที')),
 {'kind': 'duel', 'duel': 'st-final-oufilling'},
 sc('c2-07', (S, 'แพ้หรือชนะ คุณก็ยังเป็นคนไข้ นั่งลงครับ ขอผมจับชีพจร'), (O, '...ทำไมถึงยังช่วย'), (S, 'คุณหายใจไม่ออกจริงๆ นี่ครับ'), (N, 'เส้นแสงทุกเส้นค่อยๆ ไหลกลับไปหาเจ้าของ')),
 sc('c2-08', (B, 'ครบห้านาทีแล้วนะ หมอซื่อบื้อ'), (S, 'งั้นพรุ่งนี้ขออีกห้านาทีครับ'), (N, 'ตะเกียงบนเนินยังจุดทั้งคืนเหมือนเดิม แต่คราวนี้มีคนช่วยเฝ้าประตู')),
 {'kind': 'end', 'text': 'จบเรื่องราวของ SATOSHI: คัมภีร์ที่หายไป'}]
# Enemy decks follow docs/story/DECK-BUILDING-RULES.md (owner 2027-01-01: cards must belong to the character): the owner card, 4 allies that share a Fusion,
# a Story combo or a team with it, its own Signature x2 + 1-3 ally Signatures, its element board (trap = n-11), Evolution when it has a Lv.40 form, then common fillers.
TUNED = json.load(open('scripts/satoshi-decks.json')); EVO = {'norman': ['NORMAN-040'] * 3}
FILL = ['SPL-053', 'SPL-056', 'SPL-007', 'TRP-009', 'TRP-053', 'SPL-052', 'SPL-053', 'SPL-056', 'SPL-007', 'TRP-009', 'SPL-053', 'SPL-056', 'SPL-007', 'TRP-053', 'SPL-052', 'TRP-001']
LP = {'lucky': 20, 'chaem': 60, 'norman': 70, 'jaojay': 10, 'cutie': 10}   # the themed decks are weaker than the old ones: bonus LP keeps the difficulty
def tuned(k):
    lead, ally, sigs, b = TUNED[k]; n = {**{c + '-015': 3 for c in [lead, *ally]}, 'FUS-001': 3, **({'EVO-001': 3} if k in EVO else {}), **{s: 1 for s in sigs}, sigs[0]: 2, f'SPL-0{b}': 3, f'TRP-0{b - 11}': 1}
    for c in FILL:
        if sum(n.values()) < 40: n[c] = n.get(c, 0) + 1
    d = [c for c, q in n.items() for _ in range(q)]; assert len(d) == 40, (k, len(d)); return d
def duel(id, name, tune, item=None, **k): return {'id': id, 'enemyName': name, 'enemyCard': name + '-015', 'deck': tuned(tune), **({'evo': EVO[tune]} if tune in EVO else {}), 'level': 'hard', 'pays': True, **({'item': item} if item else {}), **({'bonusLp': LP[tune]} if tune in LP else {}), **k}
mine = tuned('mine')
duels = [{**duel('st-opening-point', P, 'opening'), 'level': 'easy', 'pays': False, 'playerDeck': mine}] \
      + [duel('st-' + t['id'], t['label'], t['id'], i) for t, (i, _) in zip(targets, ITEMS)] \
      + [duel('st-point', P, 'point'), duel('st-final-oufilling', O, 'oufilling', bonusLp=70, bonusDraw=1)]
out = {'id': 'satoshi', 'title': 'SATOSHI', 'subtitle': 'คัมภีร์ที่หายไป', 'cover': 'cover-square', 'items': [{'id': i, 'name': n} for i, n in ITEMS], 'duels': duels,
       'chapters': [{'id': 'st-c1', 'title': 'ตอนที่ 1: คนไข้กลางดึก', 'nodes': ch1}, {'id': 'st-c2', 'title': 'ตอนที่ 2: ห้านาที', 'nodes': ch2}]}
json.dump(out, open('db/story/satoshi.json', 'w'), ensure_ascii=False, indent=1); open('db/story/satoshi.json', 'a').write('\n')
print('scenes', json.dumps(out).count('"kind": "scene"'), 'duels', [(d['id'], len(d['deck'])) for d in duels])
