/* ลานประลอง (owner 2026-12-28): the easy mode. Loaded after the main script of play.html and uses its globals.
   Server: /api/play/arena (collection, partner, battle). The battle itself is a normal online room with a server bot. */
(function(){
let on=false;try{if(/[?&]arena=1\b/.test(location.search))localStorage.setItem('vcz_arena_on','1');on=localStorage.getItem('vcz_arena_on')==='1'}catch(e){}
const H=on?{'x-arena-preview':'1'}:{},call=(p,method,body)=>API('/arena'+p,method?{method,body:JSON.stringify(body||{})}:{},H);
const show=()=>document.body.classList.add('arenaon');
if(on)show();API('/features').then(f=>{if(f&&f.arena)show()}).catch(()=>{});/* lock state is read again below, once /me is known */

const card=id=>BY[id]||{},nm=id=>card(id).chainName||card(id).name||id,img=id=>card(id).img||'';
const usable=d=>!!d&&(d.type==='character'?+d.level===15:(d.type==='spell'||d.type==='trap')&&!(d.support&&(d.support.link||(d.support.ops||[]).some(o=>o.op==='board_element')))&&!/evolution|วิวัฒนาการ/i.test(d.text||''));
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
const lastStage=()=>VCZE.learn.LAST_STAGE,stageNow=()=>Math.min(lastStage(),Math.max(1,(lrn()||{}).stage||1));
const guard=()=>{const l=locked();document.body.classList.toggle('arenalock',!!l);if(l&&!document.body.classList.contains('ingame')&&(/\b(lbv|lbc|pvl)\b/.test($('#md').className)||$('#md .wel'))){guideDone();home()}};
let state=null;
async function load(title){
 page(head(title,'home')+'<p>กำลังโหลด…</p>');bindBack($('#md'));
 try{return state=await call('')}catch(e){page(head(title,'lobby')+`<p>${esc(e.message)}</p><button type="button" class="g arbig" id="arre">ลองใหม่</button>`);bindBack($('#md'));$('#arre').onclick=home;return null}}

async function home(){
 if(!ME.ok){toast('ลานประลองต้องมีโปรไฟล์ผู้เล่น (เชื่อมต่อไม่ได้ในตอนนี้)');return}
 const s=await load('ลานประลอง');if(!s)return;
 if(!s.started)return first(s);
 const own=new Set(s.owned),lk=locked(),m=page(head('ลานประลอง','lobby')+
  `<div class="arhero"><img src="${esc(img(s.partner))}" alt=""><div><small>คู่หูของคุณ</small><b>${esc(nm(s.partner))}</b><span>${ultLine(s.partner)}</span><button type="button" id="archg">เปลี่ยนคู่หู</button></div></div>
  <div class="armodes"><button type="button" class="g arbig" id="argo">⚔ สู้บอท<small>${s.freeBase?'ชนะ = 10 Point (วันละไม่เกิน 100)':'ชนะ = สุ่มตัวละคร 1 ใบ + 10 Point (วันละไม่เกิน 100)'}</small></button><button type="button" class="arbig" id="arpvp">🤝 สู้ผู้เล่น (PvP)<small>ชนะเกม 6 เทิร์นขึ้นไป = สุ่มการ์ด</small></button><button type="button" class="arbig" id="ardk">🃏 จัดเด็ค<small>39 ใบ + คู่หู</small></button><button type="button" class="arbig" id="arsh">🎁 ร้านสุ่มการ์ด<small>${s.price} Point ได้ 1 ใบ</small></button></div>
  ${lk?`<div class="arwar"><h3>เข้าร่วมสมรภูมิ</h3><button type="button" class="g arbig" id="arex">⚔ สอบเป็นนักรบ (ด่าน ${stageNow()}/${lastStage()})<small>ฝึกให้จบ แล้วชนะด่านสุดท้าย</small></button><button type="button" id="arrd">ฉันพร้อมแล้ว เข้าสมรภูมิเลย</button><button type="button" id="arac">บัญชีของฉัน / รหัสกู้</button></div>`:''}
  <h3>ตัวละครของลานประลอง ${own.size}/${s.characters.length}</h3>
  <div class="argrid">${[...s.characters].sort((a,b)=>own.has(b)-own.has(a)||nm(a).localeCompare(nm(b),'th')).map(id=>tile(id,own.has(id)?'':'no')).join('')}</div>`);
 bindBack(m);$('#archg').onclick=()=>pick(s);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));
 $('#argo').onclick=async e=>{e.currentTarget.disabled=true;await battle()};
 $('#arpvp').onclick=async e=>{e.currentTarget.disabled=true;await match()};
 $('#ardk').onclick=()=>deckPage(s);$('#arsh').onclick=()=>shopPage(s);
 if(lk){$('#arex').onclick=()=>{lrnSet({stage:stageNow(),partner:s.partner});guideDone();closeM();start()};
  $('#arac').onclick=()=>goTo('profile');
  $('#arrd').onclick=async()=>{if(!await uiAsk('เข้าสมรภูมิเลยหรือไม่? คุณจะเจอผู้เล่นที่มีระบบธาตุ คอมโบ และวิวัฒนาการครบ'))return;try{await ready();home();toast('ยินดีต้อนรับสู่สมรภูมิ')}catch(e){toast(e.message)}}}}
async function ready(){await call('/ready','POST');ME.warReady=true;document.body.classList.remove('arenalock')}

/* ---- arena deck: the player's own 39 cards, saved in this browser and checked again by the server ---- */
const DKEY='vcz_arena_deck',saved=()=>{try{const d=JSON.parse(localStorage.getItem(DKEY)||'null');return Array.isArray(d)?d:null}catch(e){return null}};
const poolOf=s=>new Map(DEFS.filter(usable).map(d=>[d.id,{name:d.chainName||d.name,type:d.type}]));
const haveOf=s=>{const n={};s.cards.forEach(id=>n[id]=(n[id]||0)+1);if(s.freeBase)s.characters.concat(DEFS.filter(usable).map(d=>d.id)).forEach(id=>{n['~'+id]=1});
 return id=>(n[id]||0)+(n['~'+id]||0)-(!s.freeBase&&id===s.partner?1:0)};
const okDeck=(s,d)=>d&&!VCZE.arena.arenaDeckProblem(d,poolOf(s),haveOf(s))?d:null;
const sendDeck=async()=>{const d=saved();if(!d)return{};const s=await call('');return okDeck(s,d)?{deck:d}:{}};
function deckPage(s){
 const pool=poolOf(s),have=haveOf(s),ids=[...pool.keys()].filter(id=>have(id)>0).sort((a,b)=>(pool.get(a).type!=='character')-(pool.get(b).type!=='character')||pool.get(a).name.localeCompare(pool.get(b).name,'th')),
  size=VCZE.arena.ARENA_DECK,n={};
 const total=()=>Object.values(n).reduce((a,b)=>a+b,0),put=(id,k)=>{n[id]=Math.max(0,Math.min(Math.min(3,have(id)),(n[id]||0)+k))};
 const fill=()=>{const chars=ids.filter(id=>pool.get(id).type==='character'),sup=ids.filter(id=>pool.get(id).type!=='character');
  for(const [list,cap] of [[chars,20],[sup,size],[chars,size]])for(let r=1;r<=3;r++)for(const id of list){if(total()>=Math.min(size,cap===20?20:size))break;if((n[id]||0)<Math.min(r,have(id)))put(id,1)}};
 (okDeck(s,saved())||[]).forEach(id=>put(id,1));if(!total())fill();
 const m=page(head('จัดเด็คลานประลอง','home')+`<div class="ardkbar"><b id="arcnt"></b><button type="button" id="arauto">จัดให้อัตโนมัติ</button><button type="button" id="arclr">ล้าง</button><button type="button" class="g" id="arsave">บันทึก</button></div>
  <p class="arsub">แตะการ์ดเพื่อเพิ่ม กด − เพื่อเอาออก</p><div class="argrid">${ids.map(id=>`<div class="ardc" data-c="${esc(id)}">${tile(id)}<div><button type="button" data-m="${esc(id)}" aria-label="เอาออก">−</button><span></span></div></div>`).join('')}</div>`);
 bindBack(m);
 const draw=()=>{const d=Object.entries(n).flatMap(([id,k])=>Array(k).fill(id)),bad=VCZE.arena.arenaDeckProblem(d,pool,have);
  $('#arcnt').textContent=`${total()}/${size} ใบ`;$('#arsave').disabled=!!bad;$('#arsave').title=bad||'';
  m.querySelectorAll('.ardc').forEach(e=>{const id=e.dataset.c,k=n[id]||0;e.classList.toggle('in',k>0);e.querySelector('span').textContent=`${k}/${Math.min(3,have(id))}`})};
 m.querySelectorAll('.ardc .artl').forEach(b=>b.onclick=()=>{if(total()>=size){toast(`ครบ ${size} ใบแล้ว`);return}put(b.dataset.id,1);draw()});
 m.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{put(b.dataset.m,-1);draw()});
 $('#arauto').onclick=()=>{fill();draw()};$('#arclr').onclick=()=>{Object.keys(n).forEach(k=>delete n[k]);draw()};
 $('#arsave').onclick=()=>{const d=Object.entries(n).flatMap(([id,k])=>Array(k).fill(id));try{localStorage.setItem(DKEY,JSON.stringify(d))}catch(e){}toast('บันทึกเด็คลานประลองแล้ว');home()};
 draw()}

function shopPage(s,got){
 const m=page(head('ร้านสุ่มการ์ด','home')+`<p class="arsub">คุณมี <b>${s.points}</b> Point · สุ่ม 1 ใบ ${s.price} Point · ได้การ์ดที่ยังใส่เพิ่มได้เสมอ</p>
  ${got?`<div class="arget new"><img src="${esc(img(got.id))}" alt=""><b>${esc(nm(got.id)||got.name)}</b><span>เข้าคลังแล้ว</span></div>`:''}
  <button type="button" class="g arbig" id="arbuy" ${s.points<s.price?'disabled':''}>🎁 สุ่ม 1 ใบ (${s.price} Point)</button>
  <p class="arsub">หา Point ได้จากการชนะบอท ครั้งละ 10 (วันละไม่เกิน 100)</p>`);
 bindBack(m);$('#arbuy').onclick=async e=>{e.currentTarget.disabled=true;try{const r=await call('/shop','POST');ME.points=r.points;const s2=await call('');shopPage(state=s2,r.card)}catch(e){toast(e.message);shopPage(s)}}}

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
  <p class="arsub">คู่หูมีท่าไม้ตายติดตัว · โจมตี +1 แต้ม ตัวละครเราตาย +2 แต้ม ครบ 5 กดใช้ได้ เกมละ 1 ครั้ง</p>`);
 bindBack(m);const ok=$('#arok');
 ok.onclick=async()=>{ok.disabled=true;try{const r=await call('/start','POST');reveal(r.partner,r.cards)}catch(e){toast(e.message);ok.disabled=false}}}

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
const _c=collection;collection=function(){const x=_c.apply(this,arguments);try{if(document.body.classList.contains('arenaon'))document.querySelectorAll('#md .cgrid [data-cd]').forEach(e=>{if(!usable(card(e.dataset.cd))&&!e.querySelector('.arlk')){const s=document.createElement('em');s.className='arlk';s.textContent='ใช้ได้ในสมรภูมิ';e.appendChild(s)}})}catch(e){}return x};

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-arena]');if(b){e.preventDefault();const s=b.closest('.psh');if(s)s.remove();home()}});
/* a locked account's lobby is the arena */
const _wc=welcome;welcome=function(){if(locked()){guideDone();home();return}return _wc.apply(this,arguments)};
const _lb=lobby;lobby=function(){if(locked()){home();return}return _lb.apply(this,arguments)};
/* the training is the exam: winning its last game makes a warrior */
const _lo=lrnOver;lrnOver=function(w){const st=G.lrn;_lo.apply(this,arguments);if(!locked())return;
 const acts=$('#md .lrov .acts'),last=st>=lastStage();if(last&&!w)lrnSet({...lrn(),stage:lastStage()});
 if(acts){acts.innerHTML=`<button type="button" class="g" id="arbk2" style="font-size:18px;min-width:200px">กลับลานประลอง</button>`;$('#arbk2').onclick=()=>{clearRoom();G=null;document.body.classList.remove('ingame');home()}}
 if(last){const p=$('#md .lrov p');if(p)p.textContent=w?'🎖 สอบผ่าน! คุณเป็นนักรบแล้ว เข้าสมรภูมิได้':'ยังไม่ผ่าน ลองสอบด่านสุดท้ายอีกครั้ง';if(w)ready().catch(e=>toast(e.message))}};
const _rm=refreshMe;refreshMe=async function(){const x=await _rm.apply(this,arguments);guard();return x};
/* the profile and the switch arrive on their own time: lock the lobby once both are known */
API('/features').then(f=>{flag=!!(f&&f.arena)||on}).catch(()=>{flag=on}).then(()=>{let n=0;const w=setInterval(()=>{if(ME.ok||++n>150){clearInterval(w);guard()}},200)});
window.arenaHome=home;
})();
