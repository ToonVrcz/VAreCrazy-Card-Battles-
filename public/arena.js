/* ลานประลอง (owner 2026-12-28): the easy mode. Loaded after the main script of play.html and uses its globals.
   Server: /api/play/arena (collection, partner, battle). The battle itself is a normal online room with a server bot. */
(function(){
let on=false;try{if(/[?&]arena=1\b/.test(location.search))localStorage.setItem('vcz_arena_on','1');on=localStorage.getItem('vcz_arena_on')==='1'}catch(e){}
const H=on?{'x-arena-preview':'1'}:{},call=(p,method,body)=>API('/arena'+p,method?{method,body:JSON.stringify(body||{})}:{},H);
const show=()=>document.body.classList.add('arenaon');
if(on)show();API('/features').then(f=>{if(f&&f.arena)show()}).catch(()=>{});/* lock state is read again below, once /me is known */

const card=id=>BY[id]||{},nm=id=>card(id).chainName||card(id).name||id,img=id=>card(id).img||'';
const usable=d=>!!d&&VCZE.arena.arenaUsable(d);
const tile=(id,cls)=>`<button type="button" class="artl ${cls||''}" data-id="${esc(id)}"><img src="${esc(img(id))}" alt="" loading="lazy"><span>${esc(nm(id))}</span>${card(id).type==='character'?`<i class="arut ${ult(id).kind}">${short(id)}</i>`:''}</button>`;
/* the ultimate is the partner card's own ability */
const ult=id=>E.ultEffect(card(id)),ultLine=id=>`<b>⚡ ท่าไม้ตาย</b> ${esc(E.ultText(ult(id)))} <small>(เกมละ 1 ครั้ง)</small>`;
const ICN={damage:['💥','HP−'],heal:['💚','ฟื้น '],draw:['🃏','จั่ว '],protect:['🛡','กันเป้า'],atk:['⚔','ATK']};
const short=id=>{const e=ult(id),v=ICN[e.kind]||ICN.atk;return`${v[0]} ${v[1]}${e.kind==='protect'?'':e.kind==='atk'?(e.amount<0?'−'+-e.amount:'+'+e.amount):e.amount}${e.kind==='draw'?' ใบ':' ทุกตัว'}`};
function page(html){back=null;const m=$('#md');m.className='on';m.innerHTML=`<div class="box arbox">${html}</div>`;return m}
const head=(t,back)=>`<div class="arhd"><button type="button" class="arbk" data-back="${back}">‹ กลับ</button><h2>${t}</h2></div>`;
const bindBack=m=>m.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>b.dataset.back==='lobby'?(closeM(),lobby()):home());

/* New accounts (no free base cards) live in the arena until they pass the training or say they are ready. */
let flag=false;
const locked=()=>flag&&ME.ok&&ME.freeBase===false&&!ME.warReady;
/* the guide's card texts for an account that owns only what it farmed */
const words=()=>{if(ME.ok&&ME.freeBase===false){GSTEPS[1][1]='เด็คหลัก 40 ใบ ต้องมีตัวละคร Lv.15 อย่างน้อย 3 ใบ ใส่ได้เฉพาะการ์ดที่คุณมี หาเพิ่มจากการชนะบอทและสุ่ม ไม่จัดเองก็ได้ ระบบมี ⭐ เด็คมือใหม่ให้';GSTEPS[2][1]='คุณเริ่มด้วยการ์ด 40 ใบ ใบที่เหลือต้องฟาร์ม: ชนะบอทในลานประลอง สุ่มด้วย Point หรือซื้อที่ร้านค้า'}};
/* the exam card is its own thing (owner 2026-12-29): black and white until the partner is drawn, then it starts the exam */
const drawn=s=>{document.body.classList.toggle('arstarted',!!(s&&s.started));return s};
const exam=()=>examPage();
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-arexam]');if(!b)return;e.preventDefault();
 if(!document.body.classList.contains('arstarted')){toast('สุ่มคู่หูในลานประลองก่อน แล้วจึงสอบได้');return}
 const sh=b.closest('.psh');if(sh)sh.remove();examPage()});
const guard=()=>{words();const l=locked();document.body.classList.toggle('arenalock',!!l);if(l)call('').then(drawn).catch(()=>{});if(l&&!document.body.classList.contains('ingame')&&$('#md .wel')){guideDone();lobby('')}};
window.arLocked=locked;
/* Online PvP opens to a new player as soon as they have their cards (owner 2026-12-29); the rest waits for the exam. */
const PVP='#pspvp,#lq,#lc,#lrl,#ljo,[data-evgo="pvp"]';
const CLOSED='#psbot,#psst,#lb.lbmain,[data-story],[data-adv],[data-go="rank"],[data-nav="rank"],[data-t="rank"],[data-sc="rank"],.blv,[data-evgo="story"],[data-evgo="bots"],[data-evgo="rank"]';
const shut=t=>t.closest(CLOSED)||(!document.body.classList.contains('arstarted')&&t.closest(PVP));
document.addEventListener('click',e=>{if(locked()&&e.target.closest&&shut(e.target)){e.preventDefault();e.stopPropagation();if(!document.body.classList.contains('arstarted')){toast('🔒 กด "ลานประลอง" เพื่อสุ่มการ์ดก่อน');return}const sh=e.target.closest('.psh');if(sh)sh.remove();toast('🔒 ต้องเข้าสมรภูมิก่อน: กดปุ่มสอบเข้าสมรภูมิ');home()}},true);
let state=null;
async function load(title){
 page(head(title,'home')+'<p>กำลังโหลด…</p>');bindBack($('#md'));
 try{return state=drawn(await call(''))}catch(e){page(head(title,'lobby')+`<p>${esc(e.message)}</p><button type="button" class="g arbig" id="arre">ลองใหม่</button>`);bindBack($('#md'));$('#arre').onclick=home;return null}}

async function home(){
 if(!ME.ok){toast('ลานประลองต้องมีโปรไฟล์ผู้เล่น (เชื่อมต่อไม่ได้ในตอนนี้)');return}
 const s=await load('ลานประลอง');if(!s)return;
 if(!s.started)return first(s);
 const own=new Set(s.owned),lk=locked(),m=page(head('ลานประลอง','lobby')+
  `${lk?`<div class="arwar"><h3>สอบเข้าสมรภูมิ (เปิด Story · Bot)</h3><button type="button" class="g arbig" id="arex">⚔ สอบเป็นนักรบ (บท ${lessonNow()}/${VCZE.exam.LESSONS.length})<small>เรียนการ์ดทีละประเภท แล้วชนะบอท</small></button><button type="button" id="arac">บัญชีของฉัน / รหัสกู้</button></div>`:''}
  <div class="arhero"><img src="${esc(img(s.partner))}" alt=""><div><small>คู่หูของคุณ</small><b>${esc(nm(s.partner))}</b><span>${ultLine(s.partner)}</span><button type="button" id="archg">เปลี่ยนคู่หู</button></div></div>
  <div class="armodes"><button type="button" class="g arbig" id="argo">⚔ สู้บอท<small>${s.freeBase?'ชนะ = 10 Point (วันละไม่เกิน 100)':'ชนะ = สุ่มตัวละคร 1 ใบ + 10 Point (วันละไม่เกิน 100)'}</small></button><button type="button" class="arbig" id="arpvp">🤝 สู้ผู้เล่น (PvP)<small>ชนะเกม 6 เทิร์นขึ้นไป = สุ่มการ์ด</small></button><button type="button" class="arbig" id="ardk">🃏 จัดเด็ค<small>39 ใบ + คู่หู</small></button><button type="button" class="arbig" id="arsh">🎁 ร้านสุ่มการ์ด<small>ร้านค้า · ${s.price} Point ได้ 1 ใบ</small></button></div>
  <h3>ตัวละครของลานประลอง ${own.size}/${s.characters.length}</h3>
  <div class="argrid">${[...s.characters].sort((a,b)=>own.has(b)-own.has(a)||nm(a).localeCompare(nm(b),'th')).map(id=>tile(id,own.has(id)?'':'no')).join('')}</div>`);
 bindBack(m);$('#archg').onclick=()=>pick(s);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));
 $('#argo').onclick=async e=>{e.currentTarget.disabled=true;await battle()};
 $('#arpvp').onclick=async e=>{e.currentTarget.disabled=true;await match()};
 $('#ardk').onclick=()=>arenaDeck();$('#arsh').onclick=shopPacks;
 if(lk){$('#arex').onclick=()=>exam();
  $('#arac').onclick=()=>goTo('profile');
}}
async function ready(){await call('/ready','POST');ME.warReady=true;document.body.classList.remove('arenalock')}

/* ---- arena deck: the player's own 39 cards, saved in this browser and checked again by the server ---- */
const DKEY='vcz_arena_deck',saved=()=>{try{const d=JSON.parse(localStorage.getItem(DKEY)||'null');return Array.isArray(d)?d:null}catch(e){return null}};
const poolOf=s=>new Map(DEFS.filter(usable).map(d=>[d.id,{name:d.chainName||d.name,type:d.type}]));
const haveOf=s=>{const n={};s.cards.forEach(id=>n[id]=(n[id]||0)+1);if(s.freeBase)s.characters.concat(DEFS.filter(usable).map(d=>d.id)).forEach(id=>{n['~'+id]=1});
 return id=>(n[id]||0)+(n['~'+id]||0)-(!s.freeBase&&id===s.partner?1:0)};
const okDeck=(s,d)=>d&&!VCZE.arena.arenaDeckProblem(d,poolOf(s),haveOf(s))?d:null;
const sendDeck=async()=>{const d=saved();if(!d)return{};const s=await call('');return okDeck(s,d)?{deck:d}:{}};
/* the war deck editor, with the partner on top and everything the arena cannot use greyed out */
async function arenaDeck(){
 let s;try{s=await call('')}catch(e){toast(e.message);return}
 if(!s.started){home();return}
 const pool=poolOf(s),have=haveOf(s),size=VCZE.arena.ARENA_DECK,cap=id=>pool.has(id)?Math.max(0,Math.min(3,have(id))):0;
 const list=()=>[...pool.keys()].filter(id=>cap(id)>0);
 const ar={size,ok:c=>usable(c),cap,
  head:(ids,el)=>{const bad=VCZE.arena.arenaDeckProblem(ids,pool,have);
   el.innerHTML=`<div class="ardh"><img src="${esc(img(s.partner))}" alt=""><div><b>คู่หู: ${esc(nm(s.partner))}</b><small>${esc(E.ultText(ult(s.partner)))}</small></div><button type="button" class="g" id="arsave">บันทึก</button><button type="button" id="archg">เปลี่ยน</button></div><div class="ardcnt" id="arcnt">${ids.length}/${size} ใบ + คู่หู 1</div>`;
   el.querySelector('#archg').onclick=()=>pick(s);const sv=el.querySelector('#arsave');sv.disabled=!!bad;sv.title=bad||'';sv.onclick=()=>ar.save(ids)},
  fill:cnt=>{const total=()=>Object.values(cnt).reduce((a,b)=>a+b,0),ids=list(),chars=ids.filter(id=>pool.get(id).type==='character'),sup=ids.filter(id=>pool.get(id).type!=='character');
   for(const [from,upto] of [[chars,20],[sup,size],[chars,size]])for(let r=1;r<=3;r++)for(const id of from){if(total()>=upto)break;if((cnt[id]||0)<Math.min(r,cap(id)))cnt[id]=(cnt[id]||0)+1}},
  save:ids=>{const bad=VCZE.arena.arenaDeckProblem(ids,pool,have);if(bad){toast(bad);return}try{localStorage.setItem(DKEY,JSON.stringify(ids))}catch(e){}toast('บันทึกเด็คลานประลองแล้ว');home()},
  close:home};
 let cards=okDeck(s,saved());
 if(!cards){const cnt={};(saved()||[]).forEach(id=>{if((cnt[id]||0)<cap(id))cnt[id]=(cnt[id]||0)+1});if(!Object.keys(cnt).length)ar.fill(cnt);cards=Object.entries(cnt).flatMap(([id,k])=>Array(k).fill(id))}
 deckEditor({id:null,name:'เด็คลานประลอง',cards,evo:[]},null,ar)}
const shopPacks=()=>{SHCAT='packs';shop(40)};

/* ---- PvP: wait in the arena's own queue ---- */
let waiting=null;
function stopWait(){if(waiting){clearInterval(waiting.t);waiting=null}}
async function match(){
 try{const r=await call('/match','POST',await sendDeck());
  const go=()=>{stopWait();ON={code:r.code,token:r.token,seat:r.seat,arena:{pvp:true},deckName:'ลานประลอง'};saveRoom();closeM();startPoll()};
  if(r.matched)return go();
  const auth={authorization:'Bearer '+r.token,...H},m=page(head('กำลังหาคู่ต่อสู้','home')+`<p class="arsub">รอผู้เล่นอีกคนในลานประลอง…</p><button type="button" class="g arbig" id="arbot">สู้บอทแทน</button><div class="acts"><button type="button" id="arno">ยกเลิก</button></div>`);
  const leave=async()=>{stopWait();try{await API('/rooms/'+r.code+'/leave',{method:'POST',body:'{}'},auth)}catch(e){}};
  m.querySelector('[data-back]').onclick=async()=>{await leave();home()};$('#arno').onclick=async()=>{await leave();home()};$('#arbot').onclick=async()=>{await leave();battle()};
  stopWait();waiting={t:setInterval(async()=>{if(!document.querySelector('#arbot')){leave();return}try{const v=await API('/rooms/'+r.code,{},auth);if(v.status==='playing')go()}catch(e){}},3000)};
 }catch(e){toast(e.message);home()}}

/* first visit: partner and cards are all drawn, nothing is chosen (owner 2026-12-29) */
function first(s){
 const m=page(head('ลานประลอง','lobby')+
  `<button type="button" class="g arbig" id="arok">🎲 สุ่มคู่หูและการ์ด${s.freeBase?'':' 40 ใบ'}</button>
  <p class="arsub">${s.freeBase?'สุ่มตัวละครมายืนข้างสนามเป็นคู่หูของคุณ':'สุ่มครั้งเดียว ได้คู่หู 1 ตัว และการ์ดรวม 40 ใบ'}</p>
  <p class="arsub">คู่หูมีท่าไม้ตายติดตัว · โจมตี +1 แต้ม ตัวละครเราตาย +2 แต้ม ครบ 5 กดใช้ได้ เกมละ 1 ครั้ง</p>${locked()?'<p class="arsub">⚔ สุ่มแล้วเล่น Online PvP ได้เลย · Story และ Bot ต้องสอบก่อน: สุ่ม แล้วปุ่ม "สอบเข้าสมรภูมิ" จะอยู่บนสุดของหน้าลานประลอง</p>':''}`);
 bindBack(m);const ok=$('#arok');
 ok.onclick=async()=>{ok.disabled=true;try{const r=await call('/start','POST');drawn({started:true});await refreshMe();reveal(r.partner,r.cards)}catch(e){toast(e.message);ok.disabled=false}}}

function reveal(partner,cards){
 const n=new Map();cards.forEach(id=>n.set(id,(n.get(id)||0)+1));
 const ids=[...n.keys()].sort((a,b)=>(card(a).type!=='character')-(card(b).type!=='character'));
 const m=page(`<button type="button" class="g arbig" id="arin">เข้าลานประลอง</button>
  <div class="arget new"><small>คู่หูของคุณ</small><img src="${esc(img(partner))}" alt=""><b>${esc(nm(partner))}</b><span>${ultLine(partner)}</span></div>
  ${cards.length?`<h3>ได้การ์ด ${cards.length} ใบ</h3><div class="argrid">${ids.map(id=>tile(id).replace('</span>',n.get(id)>1?` ×${n.get(id)}</span>`:'</span>')).join('')}</div>`:''}`);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));$('#arin').onclick=home}

/* later: the partner can be changed to an owned character; the confirm button stays on top */
function pick(s){
 let p=s.partner;
 const m=page(head('เปลี่ยนคู่หู','home')+
  `<div class="ardkbar"><p class="arult" id="arult">${ultLine(p)}</p><button type="button" class="g arbig" id="arok">ใช้คู่หูนี้</button></div>
  <p class="arsub">เลือกได้จากตัวละครที่คุณมี</p><div class="argrid">${s.owned.map(id=>tile(id,id===p?'on':'')).join('')}</div>`);
 bindBack(m);const ok=$('#arok');
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>{p=b.dataset.id;m.querySelectorAll('.artl').forEach(x=>x.classList.toggle('on',x===b));$('#arult').innerHTML=ultLine(p)});
 ok.onclick=async()=>{ok.disabled=true;try{await call('/partner','PUT',{partner:p});home()}catch(e){toast(e.message);ok.disabled=false}}}

async function battle(){
 try{const r=await call('/battle','POST',await sendDeck());ON={code:r.code,token:r.token,seat:r.seat,arena:{},deckName:'ลานประลอง'};saveRoom();closeM();startPoll()}catch(e){toast(e.message);home()}}

/* card details opened from an arena page: closing them brings that page back */
let back=null;
function look(id){const m=$('#md'),cls=m.className,kids=[...m.childNodes];back=()=>{m.className=cls;m.replaceChildren(...kids)};detail({id},'col',0,true)}
/* every character card says its ultimate */
const _d=detail;detail=function(c){const x=_d.apply(this,arguments);try{const cl=back&&document.querySelector('#md #cl');if(cl){const f=document.querySelector('#md .dtf');if(f)f.remove();cl.onclick=()=>{const b=back;back=null;DST=[];b()}}const d=BY[c.id]||c,at=document.querySelector('#md .dtl .dts');if(document.body.classList.contains('arenaon')&&at&&d.type==='character'&&+d.level===15&&!document.querySelector('#md .arult'))at.insertAdjacentHTML('afterend',`<p class="arult"><small>เมื่อเป็นคู่หู (ลานประลอง)</small>${ultLine(d.id)}</p>`)}catch(e){console.error(e)}return x};

/* the result: replaces the PvP end box */
let ended='';
function end(){
 const res=ON.arena&&ON.arena.result;if(!res||ended===ON.code)return;ended=ON.code;
 const w=G.winner===0,c=res.card,pvp=!!ON.arena.pvp,m=page(`<h2>${w?'🎉 ชนะ!':'💀 แพ้'}</h2>
  ${c?`<div class="arget"><img src="${esc(img(c.id))}" alt=""><b>${esc(nm(c.id)||c.name)}</b><span>${c.dup?(c.refund?`มีแล้ว เปลี่ยนเป็น +${c.refund} Point`:ME.freeBase!==false?'คุณมีตัวละครนี้แล้ว':'มีแล้ว (Point จากการ์ดซ้ำวันนี้เต็ม 200 แล้ว)'):'✨ การ์ดใหม่!'}</span></div>`:`<p class="arsub">${!pvp?'ชนะบอทจะได้สุ่มการ์ดตัวละคร 1 ใบ':w?'เกมสั้นกว่า 6 เทิร์น จึงไม่ได้สุ่มการ์ด':'ชนะผู้เล่นจะได้สุ่มการ์ด 1 ใบ'}</p>`}
  ${w&&!pvp?`<p class="arsub">${res.points?`+${res.points} Point`:'Point จากการชนะบอทวันนี้เต็ม 100 แล้ว'}</p>`:''}
  <button type="button" class="g arbig" id="aragain">สู้อีกครั้ง</button><div class="acts"><button type="button" id="arhome">กลับลานประลอง</button>${locked()?'':'<button type="button" id="arlob">ไปที่ Lobby</button>'}</div>`);
 $('#aragain').onclick=()=>{stLeave();pvp?match():battle()};$('#arhome').onclick=()=>{stLeave();home()};const lb=$('#arlob');if(lb)lb.onclick=()=>{stLeave();lobby()};
 m.querySelector('.arbox').classList.add('arend');if(c&&!c.dup)m.querySelector('.arget').classList.add('new')}

/* partner badge in the battle */
function hud(){
 const old=$('#ptn');if(old)old.remove();
 const p=G&&G.winner===null&&G.players[0].partner;if(!p||!document.body.classList.contains('ingame'))return;
 const ready=!p.used&&p.points>=5,my=G.active===0&&!G.pending&&ON&&!ON.spec,el=document.createElement('div');el.id='ptn';if(ready&&my)el.className='rdy';
 el.innerHTML=`<button type="button" class="arpic" aria-label="ดูความสามารถของคู่หู"><img src="${esc(img(p.id))}" alt=""><em>ℹ</em></button><div><b>${esc(nm(p.id))}</b>${p.used?'<i class="arused">ใช้แล้ว</i>':`<i>${[1,2,3,4,5].map(i=>`<u class="${i<=p.points?'on':''}"></u>`).join('')}</i>`}</div>${ready&&my?`<button type="button" id="ultb">⚡ ใช้<small>ท่าไม้ตาย</small></button>`:''}`;
 $('#app').appendChild(el);
 el.querySelector('.arpic').onclick=()=>detail({id:p.id},'p',0,true);   // the partner's card: stats, ability and its ultimate
 const b=el.querySelector('#ultb');if(b)b.onclick=()=>{if(ON&&!ON.busy){b.disabled=true;sendAct({t:'ult'})}}}
const _r=render;render=function(){const x=_r.apply(this,arguments);try{hud();if(ON&&ON.arena&&G&&G.winner!==null)end()}catch(e){console.error(e)}return x};

/* collection: mark what cannot be used in this mode */
const _c=collection;collection=function(){const x=_c.apply(this,arguments);try{if(locked())document.querySelectorAll('#md .cgrid [data-cd]').forEach(e=>{if(!usable(card(e.dataset.cd))&&!e.querySelector('.arlk')){e.classList.add('arx');const s=document.createElement('em');s.className='arlk';s.textContent='ใช้ได้ในสมรภูมิ';e.appendChild(s)}})}catch(e){}return x};

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-arena]');if(b){e.preventDefault();const s=b.closest('.psh');if(s)s.remove();home()}});
/* a locked account's lobby is the arena */
const _wc=welcome;welcome=function(){if(locked()){guideDone();return}return _wc.apply(this,arguments)};
/* "จัดเด็ค" while still in the arena is the arena deck */
const _dl=deckList;deckList=function(){if(locked())return arenaDeck();return _dl.apply(this,arguments)};
/* The war entrance exam (owner 2026-12-29): each card type is taught with the tutorial chapters, then played against an easy
   bot with a lent deck of that type. Passing = the card was used and the game won; the last lesson makes a warrior. */
const EXK='vcz_exam';
const passed=()=>{try{const n=+JSON.parse(localStorage.getItem(EXK)).done;return n>0?Math.min(n,VCZE.exam.LESSONS.length):0}catch(e){return 0}};
const keep=n=>{try{localStorage.setItem(EXK,JSON.stringify({done:Math.max(n,passed())}))}catch(e){}};
const lessonNow=()=>Math.min(VCZE.exam.LESSONS.length,passed()+1);
const readSet=()=>{try{return JSON.parse(localStorage.getItem('vcz_exam_read'))||[]}catch(e){return[]}};
const readNotes=n=>{try{localStorage.setItem('vcz_exam_read',JSON.stringify([...new Set([...readSet(),n])]))}catch(e){}};
const chaptersDone=l=>l.chapters.every(c=>tutDoneList().includes(c));
const taught=(l,n)=>chaptersDone(l)&&(!l.notes.length||readSet().includes(n));
/* teaching a lesson: the short notes first (what the tutorial chapters never covered), then the guided chapters */
const practise=l=>{window.EXQ=l.chapters;closeM();TUT.begin(l.chapters[0])};
function notesPage(n){
 const l=VCZE.exam.LESSONS[n-1],m=page(`<div class="arhd"><button type="button" class="arbk" id="exnb">‹ กลับ</button><h2>บท ${n}: ${esc(l.title)}</h2></div>`+
  l.notes.map(x=>`<div class="exnote"><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div>`).join('')+
  `<button type="button" class="g arbig" id="exok">${l.chapters.length?'ต่อไป: ฝึกเล่นจริง ▶':'เข้าใจแล้ว ✓'}</button>`);
 $('#exnb').onclick=()=>examPage();
 $('#exok').onclick=()=>{readNotes(n);if(l.chapters.length)practise(l);else examPage()};m.scrollTop=0}
function examPage(){
 window.EXQ=null;clearRoom();G=null;document.body.classList.remove('ingame');
 const L=VCZE.exam.LESSONS,n=lessonNow(),now=L[n-1],m=page(head('สอบเข้าสมรภูมิ','home')+
  `<p class="arsub">เรียนการ์ดทีละประเภท แล้วสู้บอทง่ายด้วยเด็คที่ให้ยืม ผ่านครบ ${L.length} บท ได้เข้าสมรภูมิ</p>`+
  L.map((l,i)=>`<div class="exrow ${i<passed()?'ok':i===n-1?'now':'later'}"><i>${i<passed()?'✓':i+1}</i><div><b>บท ${i+1}: ${esc(l.title)}</b><small>${esc(l.goal)}</small></div></div>`).join('')+
  `<div class="exnow">${now.chapters.length||now.notes.length?`<button type="button" class="arbig${taught(now,n)?'':' g'}" id="exlearn">📖 ${taught(now,n)?'เรียนซ้ำ':'1. เรียน'}</button>`:'<span></span>'}<button type="button" class="arbig${taught(now,n)?' g':''}" id="exfight"${taught(now,n)?'':' disabled'}>⚔ ${n<L.length?'2. สู้บอท':'2. สอบจริง'}</button></div>${locked()?'<div class="exskip"><button type="button" id="arrd">ฉันพร้อมแล้ว เข้าสมรภูมิเลย</button></div>':''}`);
 bindBack(m);m.querySelector('.exrow.now').scrollIntoView({block:'center'});
 if($('#exlearn'))$('#exlearn').onclick=()=>{if(now.notes.length)notesPage(n);else practise(now)};
 $('#exfight').onclick=e=>{e.currentTarget.disabled=true;startExam(n)};
 if($('#arrd'))$('#arrd').onclick=skipExam}
async function skipExam(){if(!await uiAsk('เข้าสมรภูมิเลยหรือไม่? คุณจะเจอผู้เล่นที่มีระบบธาตุ คอมโบ และวิวัฒนาการครบ'))return;try{await ready();home();toast('ยินดีต้อนรับสู่สมรภูมิ')}catch(e){toast(e.message)}}
async function startExam(n){
 /* Synergy lessons need the live teams from the server */
 if(n>=8&&!(BOTCFG&&BOTCFG.synergy&&Object.keys(BOTCFG.synergy.groups||{}).length)){try{const c=await API('/config');if(c&&c.lp)BOTCFG=c}catch(e){}
  if(!(BOTCFG&&BOTCFG.synergy&&Object.keys(BOTCFG.synergy.groups||{}).length)){toast('โหลดข้อมูลทีมไม่ได้ ลองใหม่อีกครั้ง');examPage();return}}
 const X=VCZE.exam,l=X.LESSONS[n-1],data={synergy:BOTCFG&&BOTCFG.synergy,story:VCZE.story},mm=X.examDeck(DEFS,n,Math.random,PAIRS,data),bm=X.examDeck(DEFS,n,Math.random,PAIRS,data),last=n===X.LESSONS.length;
 try{ANQ.skip()}catch(e){}guideDone();closeM();window.EXQ=null;BOTM=true;SIMPASS=false;GLV='easy';REPLAY=()=>startExam(n);BKEY=Date.now();CHAL=null;HFK='';NC.reset('bot'+BKEY,0);loadCfg();
 G=E.createGame([mm,bm],BKEY%1e9,0,{storyLinks:n>=8?VCZE.story:[],fusionPairs:PAIRS,interactive:true,manualSkill:true,cfg:X.examCfg(n,BOTCFG||undefined),extras:n>=6?[formsOf(chainsOf(mm),false),formsOf(chainsOf(bm),false)]:[[],[]]});
 X.examHand(G,n,PAIRS,data);if(X.examFoeLp(n))G.players[1].lp=X.examFoeLp(n);G.exam=n;trkStart('bot',false);HINT.arm(G,'later');mode=null;sel=null;snap=take();render();drive();
 toast('บท '+n+' · '+l.title+': '+l.goal)}
function examOver(w){
 const L=VCZE.exam.LESSONS,n=G.exam,l=L[n-1],used=!!G.exUsed||!l.use,pass=w&&used,last=n===L.length;if(pass)keep(n);
 const m=$('#md');m.className='on';m.innerHTML=`<div class="box govr lrov${pass?' win':''}" style="text-align:center"><h2>${pass?(last?'🎖 สอบผ่าน!':'✅ ผ่านบท '+n):'❌ ยังไม่ผ่าน'}</h2><p style="font-size:17px;color:#ffd54a">${pass?(last?'คุณเป็นนักรบแล้ว เข้าสมรภูมิได้':'บทต่อไป: '+esc(L[n].title)):!w?'ต้องชนะบอทให้ได้ ลองใหม่อีกครั้ง':'ชนะแล้ว แต่ยังไม่ได้ใช้การ์ดของบทนี้ · '+esc(l.goal)}</p><div class="acts"><button type="button" class="g" id="exback" style="font-size:18px;min-width:200px">${pass?(last?'เข้าลานประลอง':'บทต่อไป ▶'):'กลับหน้าสอบ'}</button>${pass?'':'<button type="button" id="exagain" style="font-size:18px">สู้ใหม่</button>'}</div></div>`;
 $('#exback').onclick=()=>{clearRoom();G=null;document.body.classList.remove('ingame');pass&&last?home():examPage()};
 if($('#exagain'))$('#exagain').onclick=()=>startExam(n);
 if(pass&&last)ready().catch(e=>toast(e.message))}
/* the goal stays in sight during an exam game */
setInterval(()=>{try{let e=document.getElementById('exgoal');const on=G&&G.exam&&G.winner===null&&document.body.classList.contains('ingame');
 if(!on){if(e)e.remove();return}if(!e){e=document.createElement('div');e.id='exgoal';document.body.appendChild(e)}
 const l=VCZE.exam.LESSONS[G.exam-1],t='🎯 เป้าหมาย: '+l.goal+(l.use&&G.exUsed?' · ใช้แล้ว ✓':'');if(e.textContent!==t)e.textContent=t}catch(x){}},300);
window.examPage=examPage;window.startExam=startExam;window.examOver=examOver;
const _lm=learnMenu;learnMenu=function(){window.EXQ=null;return _lm.apply(this,arguments)};
const _rm=refreshMe;refreshMe=async function(){const x=await _rm.apply(this,arguments);guard();return x};
/* the profile and the switch arrive on their own time: lock the lobby once both are known */
API('/features').then(f=>{flag=!!(f&&f.arena)||on}).catch(()=>{flag=on}).then(()=>{let n=0;const w=setInterval(()=>{if(ME.ok||++n>150){clearInterval(w);guard();if(ME.ok){window.arKnown=true;if(!guideSeen()&&!document.body.classList.contains('ingame')&&!$('#md .psh')&&/\b(lbc|lbv|pvl)\b/.test($('#md').className))welcome()}}},200)});
window.arenaHome=home;
})();
