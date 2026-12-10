#!/usr/bin/env python3
"""Generates migration 069 (Signature v3, owner 2026-12-10): Lv15 Signature cards should be a bit weaker than a Fusion, not far behind.
Reads the v2 op lists (the current production ops) and scales them. Run from the repo root: K_ATK=1.0 python3 scripts/gen-signature-v3.py"""
import json,os,re
src=open('scripts/gen-signature-v2.py',encoding='utf-8').read()
exec(src[src.index('S={}'):src.index('# small numeric')])   # defines b,h,d,L,A,E,O,NA,B and S (v2 ops = current production ops)
K=float(os.environ.get('K_ATK','1.0'))      # global scale of the ATK raise
KD=float(os.environ.get('K_DEF','1.0'))
# Lv15 base stats (hp, atk, def) by chain, production 2026-12-10
BASE={'1goku':(84,20,15),'baby':(70,10,18),'bam':(95,25,11),'bobo':(80,30,11),'chaem':(85,24,15),'cutie':(90,35,2),'dnman':(80,40,3),'follow-you':(90,20,14),'i-m-grape':(80,21,12),'lalaping':(80,20,17),'linlada':(90,35,3),'melon':(90,35,3),'miki':(85,24,12),'nong-taengmo':(80,30,11),'norman':(94,18,17),'pikachu':(85,40,2),'pk':(85,25,15),'pkxcy':(85,24,12),'satoshi':(60,20,11),'skymoon':(100,18,18),'tan':(90,20,15),'tee':(80,18,17),'thai26':(85,24,12),'thomas':(95,25,15),'zeesky':(78,23,16),'backji':(76,24,16),'badguy':(94,15,12),'bammie':(95,25,11),'god-wa':(90,30,11),'jaojay':(60,40,0),'leon-s-kennedy':(85,25,13),'lordnam':(85,25,15),'lucky':(76,24,16),'mon':(85,40,2),'oufilling':(90,20,17),'smile':(90,35,1),'somyes':(95,25,12),'thai32':(100,18,17),'wendywendie':(95,10,16)}
NAME={'1goku':'GUIDETEN','pikachu':'RAT THUNDER','leon-s-kennedy':'FEAW THE NECRO'}   # display names (migration 068)
LINK={}
for cid,ops in S.items(): pass
SPL_LINK={'SPL-011':'1goku','SPL-012':'baby','SPL-013':'bam','SPL-014':'bobo','SPL-015':'chaem','SPL-016':'cutie','SPL-017':'dnman','SPL-018':'follow-you','SPL-019':'i-m-grape','SPL-020':'lalaping','SPL-021':'linlada','SPL-022':'melon','SPL-023':'miki','SPL-024':'nong-taengmo','SPL-025':'norman','SPL-026':'pikachu','SPL-027':'pk','SPL-028':'pkxcy','SPL-029':'satoshi','SPL-030':'skymoon','SPL-032':'tee','SPL-033':'thai26','SPL-034':'thomas','SPL-035':'zeesky','TRP-011':'backji','TRP-012':'badguy','TRP-014':'god-wa','TRP-015':'jaojay','TRP-016':'leon-s-kennedy','TRP-020':'oufilling','TRP-023':'thai32','TRP-024':'wendywendie'}
def atk_target(base,trap=False):
    add=18 if base<=24 else 15 if base<=30 else 12 if base<=36 else 8
    return round(base+(add-(3 if trap else 0))*K)
def def_target(old,base): return round(max(old+2*KD,base+6*KD))
PERM=os.environ.get('PERM')   # experiment: permanent (until 'field') link buffs on spells, ATK +PA / DEF +PD above base
PA=int(os.environ.get('PA','10')); PD=int(os.environ.get('PD','5'))
def scale(cid,ops):
    ch=SPL_LINK[cid]; hp,atk,df=BASE[ch]; trap=cid.startswith('TRP'); out=[]
    for o in ops:
        o=dict(o)
        if PERM and cid.startswith('SPL') and o['op']=='buff' and o.get('who')=='link' and 'to' in o and o['stat'] in('atk','def'):
            o['until']='field'; o['to']=max(o['to'] if False else 0,(atk+PA) if o['stat']=='atk' else (df+PD)); out.append(o); continue
        if o['op']=='buff' and o['stat']=='atk' and o['who'] in('link','ally','other_ally','victim'):
            t=atk_target(atk,trap)
            if o['who'] in('ally','other_ally'): t=min(t,38)
            o.pop('amount',None); o['to']=max(t,o.get('to',0))
        elif o['op']=='buff' and o['stat']=='def' and 'to' in o:
            o['to']=min(24,def_target(o['to'],df)) if o['who']=='link' else min(24,o['to']+3)
        elif o['op']=='buff' and o['who']=='enemy' and o.get('amount',0)<0: o['amount']=-15
        elif o['op']=='buff' and o['who']=='attacker' and o.get('amount',0)<0: o['amount']=-16
        elif o['op']=='heal' and 'amount' in o: o['amount']+=10
        elif o['op']=='damage': o['amount']=18
        out.append(o)
    return out
UNTIL={'turn':'จนจบเทิร์นนี้','opp_turn':'จนจบเทิร์นของฝ่ายตรงข้าม','next_attack':'สำหรับการโจมตีครั้งถัดไปของเทิร์นนี้','battle':'จนจบการต่อสู้นั้น','field':'จนกว่าจะออกจากสนาม'}
WHO={'link':None,'ally':'ตัวละครฝ่ายเรา 1 ตัว','other_ally':'ตัวละครฝ่ายเราตัวอื่น 1 ตัว','enemy':'ตัวละครฝ่ายตรงข้าม 1 ตัว','attacker':'ผู้โจมตี','victim':'ตัวที่ถูกโจมตี'}
def parts(ops,nm):
    p=[]
    for o in ops:
        w=WHO.get(o.get('who','link')) or nm
        if o['op']=='buff':
            st=o['stat'].upper()
            p.append(f"{w} {st} ขึ้นเป็นอย่างน้อย {o['to']} {UNTIL[o['until']]}" if 'to' in o else f"{w} {st} {'+' if o['amount']>0 else '−'}{abs(o['amount'])} {UNTIL[o['until']]}")
        elif o['op']=='heal': p.append(f"{w} ฟื้นฟู HP {o['amount']}")
        elif o['op']=='damage': p.append(f"ทำความเสียหาย {o['amount']} ใส่ตัวละครฝ่ายตรงข้าม 1 ตัว")
        elif o['op']=='draw': p.append('จั่ว 1 ใบ (ไม่จั่วถ้ามือเต็ม)')
    return p
# current trap prefixes (the "when ..." part), production wording
PRE={'TRP-011':'เมื่อ BACKJI ถูกเลือกเป็นเป้าโจมตี','TRP-012':'เมื่อ BADGUY ถูกโจมตี','TRP-014':'เมื่อ GOD-WA ทำลายตัวละครฝ่ายตรงข้ามด้วยการโจมตี','TRP-015':'เมื่อ JAOJAY ถูกเลือกเป็นเป้าโจมตี','TRP-016':'เมื่อตัวละครฝ่ายเราตัวอื่นถูกส่งลงสุสาน','TRP-020':'เมื่อตัวละครฝ่ายเราตัวอื่นถูกส่งลงสุสาน','TRP-023':'เมื่อ THAI32 ถูกทำลายและถูกส่งลงสุสาน','TRP-024':'เมื่อ WENDYWENDIE ประกาศโจมตี'}
def text(cid,ops):
    ch=SPL_LINK[cid]; nm=NAME.get(ch,ch.upper()); ps=' และ '.join(parts(ops,nm))
    return f"ต้องมี {nm} Lv.15 ในสนาม: {ps}" if cid.startswith('SPL') else f"{PRE[cid].replace('GOD-WA','GOD-WA')}: {ps}"
def q(x): return "'"+x.replace("'","''")+"'"
J=lambda x: q(json.dumps(x,ensure_ascii=False))
up=['-- Signature v3 (owner 2026-12-10): Lv15 Signature cards are a little weaker than a Fusion, not far behind. Only support.ops numbers + rules_text change.',
    '-- Each UPDATE is guarded by the current ops, so a card edited in the CMS is left alone. Generated by scripts/gen-signature-v3.py.']
down=['-- Restores the v2 numbers of the Signature cards (only where the ops still equal the v3 ones).']
changes=[]
for cid in SPL_LINK:
    old=S[cid]; new=scale(cid,old)
    if new==old: continue
    changes.append((cid,old,new))
# TRP-013 / 019 / 022: numeric patch only
PATCH={'TRP-013':([{'op':'reduce_battle_damage','amount':12}],[{'op':'reduce_battle_damage','amount':18}],'ลดลง 12','ลดลง 18'),
       'TRP-019':([{'op':'reduce_numeric','amount':10}],[{'op':'reduce_numeric','amount':15}],'MON ลง 10','MON ลง 15'),
       'TRP-022':([{'op':'buff','who':'attacker','stat':'atk','until':'battle','amount':-10}],[{'op':'buff','who':'attacker','stat':'atk','until':'battle','amount':-14}],'-10','-14')}
for cid,(old,new,a,b_) in PATCH.items(): changes.append((cid,old,new))
OLDTXT={'TRP-013':'ลดลง 12','TRP-019':'MON ลง 10','TRP-022':'-10'}
for cid,old,new in changes:
    if cid in PATCH:
        a,b_=PATCH[cid][2],PATCH[cid][3]
        up.append(f"UPDATE cards SET support=jsonb_set(support,'{{ops}}',{J(new)}::jsonb), rules_text=replace(rules_text,{q(a)},{q(b_)}) WHERE character_id='{cid}' AND support->'ops'={J(old)}::jsonb;")
        down.append(f"UPDATE cards SET support=jsonb_set(support,'{{ops}}',{J(old)}::jsonb), rules_text=replace(rules_text,{q(b_)},{q(a)}) WHERE character_id='{cid}' AND support->'ops'={J(new)}::jsonb;")
    else:
        # rules_text is replaced by the text generated for the NEW ops; the down migration regenerates the text of the OLD ops (same wording rules)
        up.append(f"UPDATE cards SET support=jsonb_set(support,'{{ops}}',{J(new)}::jsonb), rules_text={q(text(cid,new))} WHERE character_id='{cid}' AND support->'ops'={J(old)}::jsonb;")
        down.append(f"UPDATE cards SET support=jsonb_set(support,'{{ops}}',{J(old)}::jsonb), rules_text={q(text(cid,old))} WHERE character_id='{cid}' AND support->'ops'={J(new)}::jsonb;")
open('db/migrations/069_signature_balance_v3.up.sql','w',encoding='utf-8').write('\n'.join(up)+'\n')
open('db/migrations/069_signature_balance_v3.down.sql','w',encoding='utf-8').write('\n'.join(down)+'\n')
json.dump({c:{'old':o,'new':n,'text':text(c,n) if c not in PATCH else ''} for c,o,n in changes},open('/tmp/sim/sig-v3-plan.json','w'),ensure_ascii=False,indent=1)
print(len(changes),'cards changed')
