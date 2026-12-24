#!/usr/bin/env python3
"""Builds db/story/lalaping.json: Story Mode "LALAPING" (owner 2026-12-24, approved script).
Enemy decks follow docs/story/DECK-BUILDING-RULES.md through the same builder as the deck library. Edit the dialogue in the JSON or here; re-running overwrites the JSON."""
import json, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
lib = {}; exec(open('scripts/build-story-deck-library.py').read().split('\nHAND = ')[0], lib)
def deck(cid): return lib['build'](lib['CH'][cid])[:2]
FY = {d['id']: d for d in json.load(open('db/story/follow-you.json'))['duels']}

N = 'ผู้บรรยาย'; L = 'LALAPING'; F = 'Follow You'; P = 'ผู้เล่น'; W = 'FEAW THE NECRO'; T = 'ท้ายแมม อิตาลี่'
POR = {L: 'lalaping', F: 'follow-you', W: 'feaw', 'THOMAS': 'thomas', 'SMILE': 'smile', T: 'taimam', 'WENDYWENDIE': 'wendywendie', 'SkyMoon': 'skymoon', 'SATOSHI': 'satoshi'}
form = 'lalaping'
def sc(img, *lines):
    out = []
    for who, text in lines:
        x = {'who': who, 'text': text}
        if who in POR: x['portrait'] = 'portrait-' + (form if who == L else POR[who])
        out.append(x)
    return {'kind': 'scene', 'img': img, 'lines': out}

ch1 = [
 sc('op-01', (N, 'ทุกปี ชาวเมืองคริสตัลจะมารวมตัวกันใต้คริสตัลใหญ่ แสงของมันรักษาผู้คนในเมืองนี้มานานแสนนาน')),
 sc('op-02', (L, 'เรียบร้อย! ไม่เจ็บแล้วใช่ไหม? คราวหน้าวิ่งช้าๆ หน่อยนะ'), (N, 'LALAPING คือผู้ดูแลแสงนั้น แต่เธอยังเป็นเพียงนักบวชฝึกหัด')),
 sc('op-03', ('ชาวเมือง', 'หมอกนั่นมันอะไรกัน...มีคนเดินอยู่ข้างใน!'), (L, 'ทุกคนเข้าไปในวิหารก่อน! ตรงนี้ฉันจัดการเอง!')),
 sc('op-04', (W, 'ข้าไม่ได้มาทำร้ายใคร ข้าแค่ต้องการแสงนั้น'), (L, 'ถ้าไม่มีแสงนี้ คนป่วยในเมืองจะเป็นยังไง ฉันให้ไม่ได้หรอก!'), (W, 'เช่นนั้นก็หลีกไป นักบวชฝึกหัด')),
 {'kind': 'duel', 'duel': 'lp-opening-feaw'},
 sc('op-05', (W, 'ฝีมือดีกว่าที่คิด แต่เจ้าปกป้องมันได้ไม่ตลอดหรอก'), (L, 'ไม่นะ...คริสตัล!'), (N, 'คริสตัลแตกเป็นห้าชิ้น กระจายไปคนละทิศ FEAW คว้าไว้ได้เพียงแสงที่หลงเหลือ แล้วหายไปในหมอก')),
 sc('op-06', (L, 'ฉันยิ้มให้ทุกคนมาตลอด แต่ตอนนี้...ฉันไม่รู้จะยิ้มยังไงแล้ว')),
 sc('op-07', (F, 'เจ้าเคยมอบลูกแก้วให้ข้าในวันที่ข้าไม่เหลืออะไร วันนี้ข้ามาคืนน้ำใจนั้น'), (L, 'Follow You! ตัวโตขึ้นตั้งเยอะเลย!'), (P, 'เราเห็นแสงของเมืองดับไปจากบนเขา เลยรีบมา ให้เราช่วยนะ')),
 sc('op-08', (L, 'เศษคริสตัลยังเรียกหากันอยู่! ถ้ารวบรวมครบห้าชิ้น แสงอาจกลับมาได้'), (F, 'แสงในวิหารเหลืออีกไม่นาน เราต้องไปถึงก่อนหมอกของมัน')),
 sc('op-09', (L, 'ฉันจะเอาแสงกลับมาให้ทุกคน รอฉันก่อนนะ!'), (P, 'งั้นออกเดินทางกันเลย!')),
]
ITEMS = [('courage', 'เศษแห่งความกล้า'), ('faith', 'เศษแห่งศรัทธา'), ('joy', 'เศษแห่งความสุข'), ('sincerity', 'เศษแห่งความจริงใจ'), ('patience', 'เศษแห่งความอดทน')]
got = lambda i: (N, 'ได้รับ' + dict(ITEMS)[i])
def target(id, label, card, item, before, after, x, y): return {'id': id, 'label': label, 'map': {'x': x, 'y': y}, 'card': card, 'before': before, 'duel': 'lp-' + id, 'after': after}
targets = [
 target('thomas', 'THOMAS', 'THOMAS-015', 'courage', [
  sc('thomas-01', (N, 'แสงแรกพามาถึงหมู่บ้านที่ไฟไม่เคยมอด ชายคนหนึ่งยืนอยู่กลางเปลวเพลิง')),
  sc('thomas-02', (L, 'THOMAS! แผลที่ไหล่หายดีแล้วใช่ไหม?'), ('THOMAS', 'เธอเคยดึงฉันออกจากกองไฟ ฉันไม่เคยลืม เพราะแบบนั้นฉันถึงให้เศษนี้ไม่ได้'), ('THOMAS', 'ใครถือมัน หมอกจะตามล่าคนนั้น ถ้าจะเอาไป ก็พิสูจน์ก่อนว่าพวกเธอรอดได้')),
  sc('thomas-03', ('THOMAS', 'ฉันไม่ออมมือให้ผู้มีพระคุณหรอกนะ!'))], [
  sc('thomas-04', ('THOMAS', '...ครั้งนี้เธอไม่ต้องให้ฉันห่วงแล้วสินะ เอาไป'), (L, 'ขอบคุณนะ ที่กลัวแทนฉันมาตลอด'), got('courage'))], 16, 26),
 target('smile', 'SMILE', 'SMILE-015', 'faith', [
  sc('smile-01', (N, 'ภายในวิหารสายน้ำ เศษคริสตัลลอยอยู่ในฟองน้ำที่ไม่มีวันแตก')),
  sc('smile-02', ('SMILE', 'เธอรักษาทุกคนที่ขอ LALAPING แล้วใครรักษาเธอล่ะ?'), (L, 'ฉันไม่เป็นไรหรอก! แค่ทุกคนยิ้มได้ก็พอแล้ว'), ('SMILE', 'นั่นแหละที่ฉันไม่เห็นด้วย ศรัทธาที่ลืมตัวเอง สักวันจะแตกเหมือนคริสตัลนั่น')),
  sc('smile-03', ('SMILE', 'แสดงให้ฉันเห็นสิ ว่าเธอยอมให้คนอื่นช่วยเป็นแล้ว!'))], [
  sc('smile-04', ('SMILE', 'เธอไม่ได้สู้คนเดียวจริงๆ ด้วย รับไปเถอะ แล้วพักบ้างนะ'), (L, 'เราเชื่อคนละแบบ แต่ฉันดีใจที่ได้ฟังเธอ'), got('faith'))], 83, 28),
 target('taimam', T, 'THAI32-015', 'joy', [
  sc('taimam-01', (N, 'หน้าประตูศักดิ์สิทธิ์ที่ควรเงียบสงบ กลับมีกลิ่นพิซซ่าลอยมาแต่ไกล')),
  sc('taimam-02', (T, 'หยุด! ใครจะผ่านประตูนี้ต้องกินก่อน! สีหน้าแบบนั้นใช้ไม่ได้เลย!'), (L, 'แต่พวกเรารีบ คนในเมืองกำลังรออยู่...'), (T, 'ยิ่งรีบยิ่งต้องกิน! แล้วก็มาดวลกันสักตา คนที่ลืมสนุกถือเศษนี้ไม่ได้หรอก!')),
  sc('taimam-03', (T, 'อาหารอร่อย อารมณ์ดี ไพ่ก็มาดี! เริ่มเลย!'))], [
  sc('taimam-04', (T, 'นั่นไง หัวเราะได้แล้ว! เศษนี้ส่องแสงเพราะเธอเลยนะ'), (L, 'ฉันลืมไปเลย ว่ายิ้มเพราะมีความสุขจริงๆ มันเป็นแบบนี้'), got('joy'))], 17, 66),
 target('wendywendie', 'WENDYWENDIE', 'WENDYWENDIE-015', 'sincerity', [
  sc('wendy-01', (N, 'ในตลาดที่ทุกอย่างมีราคา เศษคริสตัลถูกวางขายอยู่บนผ้ากำมะหยี่')),
  sc('wendy-02', ('WENDYWENDIE', 'ของแท้จากเมืองคริสตัล! เจ้าของเก่าร้องไห้แทบขาดใจเลยนะ!'), (L, 'เจ้าของเก่าคือฉันเอง แล้วฉันก็ร้องไห้จริงๆ ด้วย'), ('WENDYWENDIE', '...เธอนี่ ไม่คิดจะโกหกต่อราคาหน่อยเหรอ?')),
  sc('wendy-03', ('WENDYWENDIE', 'เอางี้ ชนะฉันได้ก็เอาไปฟรี แต่ฉันโกงเก่งนะ บอกไว้ก่อน!'))], [
  sc('wendy-04', ('WENDYWENDIE', 'โกงแล้วยังแพ้อีก! เอาไปเลย ถือว่าฉันจ่ายค่าความซื่อของเธอ'), (L, 'เห็นไหม พูดความจริงก็ได้ของคืนเหมือนกัน!'), got('sincerity'))], 50, 78),
 target('skymoon', 'SkyMoon', 'SKYMOON-015', 'patience', [
  sc('skymoon-01', (N, 'เสียงค้อนดังก้องทั้งป่า จังหวะเดิมไม่เคยเปลี่ยนแม้แต่ครั้งเดียว')),
  sc('skymoon-02', ('SkyMoon', 'ข้าตีมันมาสามวันแล้ว ไม่บุบสักนิด ของดีจริงๆ!'), (L, 'ลุงคะ นั่นหัวใจของเมืองหนูนะ อย่าตีแรงสิ!'), ('SkyMoon', 'ฮ่าๆ! งั้นมาดูกันว่าเจ้าแกร่งเท่ามันไหม')),
  sc('skymoon-03', ('SkyMoon', 'เหล็กดีต้องผ่านไฟ คนดีก็เหมือนกัน!'))], [
  sc('skymoon-04', ('SkyMoon', 'เจ้าผ่านไฟแล้ว เมื่อได้ครบห้าชิ้น จุดไฟเรียกข้า ข้าจะไปหลอมให้เอง'), (L, 'สัญญานะคะ!'), got('patience'))], 83, 66),
]
# Scenes on the road: played when the player returns to the map with exactly `at` shards.
interludes = [
 {'at': 1, 'scenes': [sc('camp-01', (L, 'ตอนนั้นเธอยังตัวเท่านี้เองนะ อุ้มได้ด้วย!'), (F, '...เรื่องนั้นไม่ต้องพูดถึงก็ได้'))]},
 {'at': 3, 'scenes': [sc('camp-02', (F, 'หมอกตามมาทันแล้ว อยู่หลังข้าไว้!'), (L, 'เดี๋ยวก่อน...คนในหมอกพวกนั้น เขากำลังร้องไห้อยู่'))]},
]
ch1 += [{'kind': 'hub', 'prompt': 'จะไปตามหาเศษไหนก่อนดี?', 'targets': targets, 'interludes': interludes},
        sc('camp-03', (L, 'ครบแล้ว! กลับบ้านกันเถอะ ทุกคนรออยู่'))]
ch2 = [sc('c2-01', ('SkyMoon', 'ไฟของข้าหลอมได้แค่รูปทรง ส่วนแสงข้างในต้องเป็นเจ้า'), (L, 'ความกล้า ศรัทธา ความสุข ความจริงใจ ความอดทน...ฉันจำได้หมดแล้ว')),
       sc('c2-02', (N, 'คริสตัลค่อยๆ ประสานเข้าหากัน และแสงของมันเลือกเธอเป็น Bishop แห่งเมืองคริสตัล'))]
form = 'lalaping-bishop'
ch2 += [sc('c2-03', (W, 'ขอบใจที่ซ่อมมันให้ ทีนี้ข้าจะได้พาพวกเขากลับมาเสียที'), (L, 'พวกเขา...คือใครเหรอ?')),
        sc('c2-04', (W, 'คนในหมู่บ้านข้า ไม่มีนักบวชคนไหนมาทัน ข้าทำได้แค่ไม่ปล่อยมือพวกเขา'), (F, 'เจ้ารั้งพวกเขาไว้เพราะรัก แต่พวกเขากำลังเจ็บปวด'), (W, 'เงียบ! แสงนั้นจะชุบชีวิตทุกคนได้!')),
        sc('c2-05', (L, 'ฉันจะไม่ให้แสงนี้กับคุณ แต่ฉันก็จะไม่ทิ้งพวกเขาเหมือนกัน!')),
        {'kind': 'duel', 'duel': 'lp-final-feaw'},
        sc('c2-06', (W, 'ข้าแค่...ไม่อยากให้ใครลืมพวกเขา'), (L, 'งั้นบอกชื่อพวกเขาให้ฉันฟังสิ ทุกคนเลย'))]
form = 'lalaping-saint'
ch2 += [sc('c2-07', (N, 'FEAW เอ่ยชื่อทีละคน และทุกชื่อก็กลายเป็นแสง LALAPING ในร่าง Saint Bishop ส่งพวกเขากลับไปพักอย่างสงบ')),
        sc('c2-08', ('วิญญาณเด็ก', 'ขอบคุณนะพี่ ที่ไม่เคยปล่อยมือเลย'), (W, '...ไปเถอะ คราวนี้ข้าไม่รั้งแล้ว')),
        sc('c2-09', (L, 'ขอบคุณนะ Follow You ทีนี้เราหายกันแล้ว!'), (F, 'เพื่อนกันไม่ต้องนับว่าใครติดใคร')),
        sc('c2-10', ('SATOSHI', 'ขอโทษครับ ที่นี่มีผู้ใช้แสงรักษาใช่ไหม? คัมภีร์ของผมถูกฉีก และมีคนกำลังใช้หน้าที่หายไปทำสิ่งเลวร้าย'), (L, 'เข้ามาก่อนสิ! ฉันชื่อ LALAPING แล้วคุณล่ะ?'), ('SATOSHI', 'ผมชื่อ SATOSHI ครับ')),
        {'kind': 'end', 'text': 'โปรดติดตามเรื่องราวของ SATOSHI: คัมภีร์ที่หายไป'}]

# Decks tuned with simulated duels (60 per reference deck, 2026-12-24): lead, allies, Signature card, element board spell.
TUNED = {
    'thomas': ('THOMAS-015', ['OUFILLING-015', 'SATOSHI-015', 'SOMYES-015', 'PIKACHU-015'], 'SPL-034', 36),   # player bot wins 70% / 52%
    'smile': ('SMILE-015', ['PIKACHU-015', 'SKYRA-015', 'CUTIE-015', 'SOMYES-015'], 'TRP-021', 37),   # player bot wins 68% / 62%
    'taimam': ('THAI32-015', ['SATOSHI-015', 'SKYRA-015', 'CHAEM-015', 'OUFILLING-015'], 'TRP-023', 44),   # player bot wins 85% / 67%
    'wendywendie': ('WENDYWENDIE-015', ['BAMMIE-015', 'TEE-015', 'BAM-015', 'SATOSHI-015'], 'TRP-024', 41),   # player bot wins 88% / 68%
    'skymoon': ('SKYMOON-015', ['OUFILLING-015', 'BAM-015', 'CUTIE-015', 'SKYRA-015'], 'SPL-030', 40),   # player bot wins 68% / 63%
    'feaw': ('LEON-S-KENNEDY-015', ['BAMMIE-015', 'DNMAN-015', 'OUFILLING-015', 'CHAEM-015'], 'TRP-016', 43),   # player bot wins 45% / 57%
}
CORE = {'FUS-001': 3, 'SPL-053': 3, 'SPL-056': 3, 'SPL-007': 3, 'TRP-009': 2, 'TRP-053': 2, 'SPL-052': 2, 'TRP-001': 1}
def tuned(k):
    lead, ally, sig, b = TUNED[k]; n = {**{c: 3 for c in [lead, *ally]}, **CORE, sig: 2, f'SPL-0{b}': 3, f'TRP-0{b - 11}': 1}
    d = [c for c, q in n.items() for _ in range(q)]; assert len(d) == 40, (k, len(d)); return d
def duel(id, name, card, item=None, tune=None, **k):
    d, evo = (tuned(tune), None) if tune else deck(card); return {'id': id, 'enemyName': name, 'enemyCard': card, 'deck': d, 'level': 'hard', 'pays': True, **({'item': item} if item else {}), **({'evo': evo} if evo else {}), **k}
# Opening duel: fixed LALAPING deck (her own story deck without the Evolution card, which a fixed deck cannot use).
mine = [c for c in FY['lalaping']['deck'] if c != 'EVO-001']
for c in ('SPL-054', 'TRP-040', 'SPL-053', 'SPL-057', 'SPL-003'):
    while len(mine) < 40 and mine.count(c) < 3: mine.append(c)
duels = [duel('lp-opening-feaw', W, 'LEON-S-KENNEDY-015', playerDeck=mine)] \
      + [duel('lp-' + t['id'], t['label'], t['card'], i, t['id']) for t, (i, _) in zip(targets, ITEMS)] \
      + [duel('lp-final-feaw', W, 'LEON-S-KENNEDY-015', tune='feaw', bonusLp=100, bonusDraw=2)]
duels[0].update(level='easy', pays=False)
out = {'id': 'lalaping', 'title': 'LALAPING', 'subtitle': 'แสงแห่งเมืองคริสตัล', 'cover': 'cover-square', 'items': [{'id': i, 'name': n} for i, n in ITEMS], 'duels': duels,
       'chapters': [{'id': 'lp-c1', 'title': 'ตอนที่ 1: คืนที่แสงดับ', 'nodes': ch1}, {'id': 'lp-c2', 'title': 'ตอนที่ 2: แสงสำหรับทุกคน', 'nodes': ch2}]}
json.dump(out, open('db/story/lalaping.json', 'w'), ensure_ascii=False, indent=1); open('db/story/lalaping.json', 'a').write('\n')
print('scenes', json.dumps(out).count('"kind": "scene"'), 'duels', [(d['id'], len(d['deck'])) for d in duels])
