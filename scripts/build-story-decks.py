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
 'opening-godwa':(deck([('GOD-WA-015',3),('MON-015',3),('BADGUY-015',3),('TEE-015',3),('JAOJAY-015',3),('TRP-014',3),('SPL-041',2),('TRP-030',1),('SPL-009',2),('TRP-007',2),('SPL-001',2),('SPL-004',2),('SPL-003',1),('TRP-001',1),('TRP-002',2),('TRP-009',1),('TRP-003',1),('SPL-005',1),('EVO-001',2),('SPL-002',2)]),['BADGUY-040','BADGUY-040','TEE-040']),
 'pk':(deck([('PK-015',3),('CHAEM-015',3),('TAN-015',3),('MON-015',3),('SKYMOON-015',3),('SPL-027',3),('SPL-005',3),('SPL-002',2),('SPL-003',2),('SPL-004',1),('SPL-001',2),('TRP-001',2),('TRP-010',2),('TRP-002',2),('TRP-004',1),('TRP-003',1),('SPL-008',1),('TRP-005',1),('SPL-007',2)]),[]),
 'guideten':(deck([('1GOKU-015',3),('BAM-015',3),('LINLADA-015',3),('I-M-GRAPE-015',3),('THOMAS-015',3),('SPL-036',3),('TRP-025',1),('SPL-011',3),('EVO-001',3),('SPL-004',3),('SPL-001',3),('SPL-003',2),('TRP-002',2),('TRP-001',2),('TRP-006',1),('SPL-007',1),('TRP-009',1)]),['1GOKU-040','1GOKU-040','1GOKU-040']),
 'lalaping':(deck([('LALAPING-015',3),('SATOSHI-015',3),('BABY-015',3),('THAI32-015',3),('THOMAS-015',2),('SPL-044',3),('TRP-033',1),('SPL-020',3),('EVO-001',2),('SPL-001',1),('SPL-002',2),('SPL-003',2),('SPL-004',2),('TRP-001',2),('TRP-009',3),('SPL-001',2),('SPL-007',3)]),['LALAPING-040','LALAPING-040','LALAPING-070','SATOSHI-040','SATOSHI-040','SATOSHI-070']),
 'bobo':(deck([('BOBO-015',3),('BAMMIE-015',3),('BACKJI-015',3),('JAOJAY-015',3),('LUCKY-015',2),('LINLADA-015',1),('SPL-037',3),('TRP-026',1),('SPL-014',3),('SPL-004',2),('SPL-001',3),('SPL-003',2),('SPL-007',3),('TRP-001',2),('TRP-002',2),('TRP-009',3),('TRP-004',1)]),[]),
 'asuna':(deck([('ASUNA-015',3),('OUFILLING-015',3),('SATOSHI-015',3),('PKXCY-015',3),('CHAEM-015',3),('SPL-050',3),('EVO-001',1),('SPL-001',1),('SPL-003',3),('SPL-002',3),('TRP-001',3),('TRP-009',2),('TRP-008',1),('SPL-004',3),('SPL-007',3),('SPL-001',2)]),['SATOSHI-040','SATOSHI-040','SATOSHI-070']),
}
for d in j['duels']:
    d['deck'],evo=D[d['id']]
    if evo: d['evo']=evo
    else: d.pop('evo',None)
open(P,'w').write(json.dumps(j,ensure_ascii=False,indent=1)+'\n')
print('ok')
