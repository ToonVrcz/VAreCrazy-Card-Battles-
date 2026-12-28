/* ลานประลอง (owner 2026-12-28): the easy mode. Loaded after the main script of play.html and uses its globals.
   Server: /api/play/arena (collection, partner, battle). The battle itself is a normal online room with a server bot. */
(function(){
let on=false;try{if(/[?&]arena=1\b/.test(location.search))localStorage.setItem('vcz_arena_on','1');on=localStorage.getItem('vcz_arena_on')==='1'}catch(e){}
const H=on?{'x-arena-preview':'1'}:{},call=(p,method,body)=>API('/arena'+p,method?{method,body:JSON.stringify(body||{})}:{},H);
const show=()=>document.body.classList.add('arenaon');
if(on)show();API('/features').then(f=>{if(f&&f.arena)show()}).catch(()=>{});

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

async function home(){
 if(!ME.ok){toast('ลานประลองต้องมีโปรไฟล์ผู้เล่น (เชื่อมต่อไม่ได้ในตอนนี้)');return}
 page(head('ลานประลอง','lobby')+'<p>กำลังโหลด…</p>');bindBack($('#md'));
 let s;try{s=await call('')}catch(e){page(head('ลานประลอง','lobby')+`<p>${esc(e.message)}</p><button type="button" class="g arbig" id="arre">ลองใหม่</button>`);bindBack($('#md'));$('#arre').onclick=home;return}
 if(!s.started)return pick(s,true);
 const own=new Set(s.owned),m=page(head('ลานประลอง','lobby')+
  `<div class="arhero"><img src="${esc(img(s.partner))}" alt=""><div><small>คู่หูของคุณ</small><b>${esc(nm(s.partner))}</b><span>${ultLine(s.partner)}</span><button type="button" id="archg">เปลี่ยนคู่หู</button></div></div>
  <button type="button" class="g arbig" id="argo">⚔ สู้บอท<small>ชนะ = สุ่มการ์ดตัวละคร 1 ใบ</small></button>
  <h3>ตัวละครของลานประลอง ${own.size}/${s.characters.length}</h3>
  <div class="argrid">${[...s.characters].sort((a,b)=>own.has(b)-own.has(a)||nm(a).localeCompare(nm(b),'th')).map(id=>tile(id,own.has(id)?'':'no')).join('')}</div>`);
 bindBack(m);$('#archg').onclick=()=>pick(s,false);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));
 $('#argo').onclick=async e=>{e.currentTarget.disabled=true;await battle()}}

/* first visit (first=true): partner + ultimate, then the 40 cards. Later: change partner among owned characters. */
function pick(s,first){
 let p=s.partner;
 const m=page(head(first?'เลือกคู่หู':'เปลี่ยนคู่หู',first?'lobby':'home')+
  `<p class="arsub">${first?'เลือกตัวละคร 1 ใบมายืนข้างสนาม แล้วรับการ์ดสุ่ม 40 ใบ (ได้ครั้งเดียว)':'เลือกได้จากตัวละครที่คุณมีในลานประลอง'}</p>
  <div class="argrid">${(first?s.characters:s.owned).map(id=>tile(id,id===p?'on':'')).join('')}</div>
  <p class="arsub">ท่าไม้ตายติดมากับการ์ด · โจมตี +1 แต้ม ตัวละครเราตาย +2 แต้ม ครบ 5 กดใช้ได้ เกมละ 1 ครั้ง</p>
  <p class="arult" id="arult">${p?ultLine(p):'แตะตัวละครเพื่อดูท่าไม้ตาย'}</p>
  <button type="button" class="g arbig" id="arok" ${p?'':'disabled'}>${first?'เริ่ม รับการ์ด 40 ใบ':'ใช้คู่หูนี้'}</button>`);
 bindBack(m);const ok=$('#arok');
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>{p=b.dataset.id;m.querySelectorAll('.artl').forEach(x=>x.classList.toggle('on',x===b));ok.disabled=false;$('#arult').innerHTML=ultLine(p)});
 ok.onclick=async()=>{ok.disabled=true;try{
  if(first){const r=await call('/start','POST',{partner:p});reveal(p,r.cards)}else{await call('/partner','PUT',{partner:p});home()}
 }catch(e){toast(e.message);ok.disabled=false}}}

function reveal(partner,cards){
 const n=new Map();cards.forEach(id=>n.set(id,(n.get(id)||0)+1));
 const ids=[...n.keys()].sort((a,b)=>(card(a).type!=='character')-(card(b).type!=='character'));
 const m=page(`<h2>ได้การ์ด ${cards.length} ใบ</h2><p class="arsub">คู่หู: ${esc(nm(partner))}</p><div class="argrid">${ids.map(id=>tile(id).replace('</span>',n.get(id)>1?` ×${n.get(id)}</span>`:'</span>')).join('')}</div><button type="button" class="g arbig" id="arin">เข้าลานประลอง</button>`);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));$('#arin').onclick=home}

async function battle(){
 try{const r=await call('/battle','POST');ON={code:r.code,token:r.token,seat:r.seat,arena:{},deckName:'ลานประลอง'};saveRoom();closeM();startPoll()}catch(e){toast(e.message);home()}}

/* card details opened from an arena page: closing them brings that page back */
let back=null;
function look(id){const m=$('#md'),cls=m.className,kids=[...m.childNodes];back=()=>{m.className=cls;m.replaceChildren(...kids)};detail({id},'col',0,true)}
/* every character card says its ultimate */
const _d=detail;detail=function(c){const x=_d.apply(this,arguments);try{const cl=back&&document.querySelector('#md #cl');if(cl){const f=document.querySelector('#md .dtf');if(f)f.remove();cl.onclick=()=>{const b=back;back=null;DST=[];b()}}const d=BY[c.id]||c,at=document.querySelector('#md .dtl .dts');if(document.body.classList.contains('arenaon')&&at&&d.type==='character'&&+d.level===15&&!document.querySelector('#md .arult'))at.insertAdjacentHTML('afterend',`<p class="arult"><small>เมื่อเป็นคู่หู (ลานประลอง)</small>${ultLine(d.id)}</p>`)}catch(e){console.error(e)}return x};

/* the result: replaces the PvP end box */
let ended='';
function end(){
 const res=ON.arena&&ON.arena.result;if(!res||ended===ON.code)return;ended=ON.code;
 const w=G.winner===0,c=res.card,m=page(`<h2>${w?'🎉 ชนะ!':'💀 แพ้'}</h2>
  ${c?`<div class="arget"><img src="${esc(img(c.id))}" alt=""><b>${esc(nm(c.id)||c.name)}</b><span>${c.dup?(c.refund?`มีแล้ว เปลี่ยนเป็น +${c.refund} Point`:'มีแล้ว (Point จากการ์ดซ้ำวันนี้เต็ม 200 แล้ว)'):'✨ การ์ดใหม่!'}</span></div>`:`<p class="arsub">ชนะบอทจะได้สุ่มการ์ดตัวละคร 1 ใบ</p>`}
  <button type="button" class="g arbig" id="aragain">สู้อีกครั้ง</button><div class="acts"><button type="button" id="arhome">กลับลานประลอง</button><button type="button" id="arlob">ไปที่ Lobby</button></div>`);
 $('#aragain').onclick=()=>{stLeave();battle()};$('#arhome').onclick=()=>{stLeave();home()};$('#arlob').onclick=()=>{stLeave();lobby()};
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
window.arenaHome=home;
})();
