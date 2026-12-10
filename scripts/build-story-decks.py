#!/usr/bin/env python3
"""Rebuilds the enemy decks in db/story/follow-you.json: each enemy's deck is built around their own card (see docs/story/enemy-decks.md)."""
import json
P='db/story/follow-you.json'
j=json.load(open(P))
def deck(spec):
    out=[]
    for cid,n in spec: out+= [cid]*n
    assert len(out)==40,(len(out)); assert all(out.count(c)<=3 for c in set(out)); return out
D={
 'opening-godwa':(deck([('GOD-WA-015',3),('MON-015',3),('BADGUY-015',3),('TEE-015',3),('JAOJAY-015',3),('THAI26-015',3),('FUS-001',3),('TRP-014',3),('SPL-041',2),('TRP-030',1),('TRP-007',2),('SPL-053',1),('SPL-052',1),('SPL-005',2),('SPL-002',2),('TRP-006',1),('SPL-070',1),('SPL-009',1),('TRP-002',1),('SPL-007',1)]),[]),
 'pk':(deck([('PK-015',3),('LINLADA-015',3),('SKYMOON-015',3),('CHAEM-015',3),('TAN-015',3),('FUS-001',3),('SPL-027',3),('SPL-005',2),('SPL-063',2),('SPL-064',1),('SPL-056',3),('SPL-055',2),('SPL-057',1),('TRP-001',2),('TRP-040',1),('TRP-044',1),('SPL-007',2),('SPL-001',1),('TRP-002',1)]),[]),
 'guideten':(deck([('1GOKU-015',3),('TEE-015',3),('SMILE-015',3),('LALAPING-015',3),('BAM-015',3),('LINLADA-015',2),('FUS-001',3),('SPL-036',3),('TRP-025',1),('SPL-011',3),('EVO-001',3),('SPL-053',2),('SPL-056',2),('SPL-007',2),('TRP-009',2),('TRP-053',1),('TRP-001',1)]),['1GOKU-040','1GOKU-040','1GOKU-040']),
 'lalaping':(deck([('LALAPING-015',3),('SATOSHI-015',2),('THOMAS-015',3),('1GOKU-015',3),('PKXCY-015',3),('WENDYWENDIE-015',3),('OUFILLING-015',2),('FUS-001',3),('SPL-044',2),('SPL-020',3),('EVO-001',2),('SPL-056',2),('SPL-052',1),('SPL-058',1),('SPL-007',2),('TRP-009',2),('TRP-001',1),('TRP-040',1),('SPL-053',1)]),['LALAPING-040','LALAPING-040','LALAPING-070']),
 'bobo':(deck([('BOBO-015',3),('BAMMIE-015',3),('BACKJI-015',3),('JAOJAY-015',2),('FOLLOW-YOU-015',3),('LINLADA-015',1),('FUS-001',3),('SPL-037',3),('TRP-026',1),('SPL-014',3),('SPL-053',3),('SPL-056',3),('SPL-052',1),('TRP-053',2),('SPL-007',3),('TRP-009',2),('TRP-001',1)]),[]),
 'asuna':(deck([('ASUNA-015',3),('OUFILLING-015',3),('SATOSHI-015',3),('PKXCY-015',3),('CHAEM-015',3),('FOLLOW-YOU-015',2),('FUS-001',3),('SPL-050',3),('SPL-056',3),('SPL-052',3),('SPL-057',1),('SPL-053',3),('TRP-054',1),('TRP-045',1),('TRP-040',1),('TRP-053',2),('SPL-007',2)]),[]),
}
FINAL=(deck([('GOD-WA-015',3),('MON-015',3),('BADGUY-015',3),('TEE-015',3),('THAI26-015',3),('JAOJAY-015',2),('FUS-001',3),('TRP-014',3),('SPL-041',2),('SPL-053',3),('SPL-007',3),('TRP-009',2),('SPL-047',2),('SPL-062',3),('TRP-036',2)]),[])
if not any(d['id']=='final-godwa' for d in j['duels']):
    j['duels'].append({'id':'final-godwa','enemyName':'GOD WA','enemyCard':'GOD-WA-015','deck':[],'level':'hard','pays':True,'bonusLp':100})
D['final-godwa']=FINAL
c2=[c for c in j['chapters'] if c['id']=='c2-ritual'][0]
if not any(n.get('duel')=='final-godwa' for n in c2['nodes']):
    i=[k for k,n in enumerate(c2['nodes']) if n['kind']=='end'][0]
    c2['nodes'][i:i]=[
     {'kind':'scene','img':'op-06','lines':[{'who':'GOD WA','text':'ขอบใจที่รวมของทั้งห้าชิ้นไว้ให้ข้านะ','portrait':'portrait-godwa'},{'who':'Copter','text':'GOD WA! ครั้งนี้ฉันไม่หนีแล้ว','portrait':'portrait-copter'}]},
     {'kind':'duel','duel':'final-godwa'},
     {'kind':'scene','img':'op-08','lines':[{'who':'GOD WA','text':'ไม่...เป็นไปไม่ได้...','portrait':'portrait-godwa'}]}]
for d in j['duels']:
    d['deck'],evo=D[d['id']]
    if d['id']=='final-godwa': d['bonusLp']=100; d['bonusDraw']=2   # very hard: the bot starts with 200 LP
    if d['id']=='opening-godwa': d['level']='easy'   # beginner level: the opening duel must be winnable with the fixed deck
    if evo: d['evo']=evo
    else: d.pop('evo',None)
open(P,'w').write(json.dumps(j,ensure_ascii=False,indent=1)+'\n')
print('ok')
