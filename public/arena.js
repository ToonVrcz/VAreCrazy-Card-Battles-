/* ลานประลอง (owner 2026-12-28): the easy mode. Loaded after the main script of play.html and uses its globals.
   Server: /api/play/arena (collection, partner, battle). The battle itself is a normal online room with a server bot. */
(function(){
let on=false;try{if(/[?&]arena=1\b/.test(location.search))localStorage.setItem('vcz_arena_on','1');on=localStorage.getItem('vcz_arena_on')==='1'}catch(e){}
const H=on?{'x-arena-preview':'1'}:{},call=(p,method,body)=>API('/arena'+p,method?{method,body:JSON.stringify(body||{})}:{},H);
const show=()=>document.body.classList.add('arenaon');
if(on)show();API('/features').then(f=>{if(f&&f.arena)show();window.arRooms=!!(f&&f.arenaRooms)}).catch(()=>{});/* lock state is read again below, once /me is known */

const card=id=>BY[id]||{},nm=id=>card(id).chainName||card(id).name||id,img=id=>card(id).img||'';
const usable=d=>!!d&&VCZE.arena.arenaUsable(d);
const tile=(id,cls)=>`<button type="button" class="artl ${cls||''}" data-id="${esc(id)}"><img src="${esc(img(id))}" alt="" loading="lazy"><span>${esc(nm(id))}</span>${card(id).type==='character'?`<i class="arut ${ult(id).kind}">${short(id)}</i>`:''}</button>`;
/* the ultimate is the partner card's own ability */
const ult=id=>E.ultEffect(card(id)),ultLine=id=>`<b>⚡ ท่าไม้ตาย</b> ${esc(E.ultText(ult(id)))} <small>(เกมละ 1 ครั้ง)</small>`;
const ICN={damage:['💥','HP−'],heal:['💚','ฟื้น '],draw:['🃏','จั่ว '],protect:['🛡','กันเป้า'],atk:['⚔','ATK']};
/* one icon and word per part of a partner ultimate (engine ULT_PARTS) */
const PART={A:'💥ตีหมู่',B:'💥ตีแรง',C:'💥LP',D:'💚ฟื้น',E:'💚LP',F:'⚔บัฟ',G:'🛡DEF',H:'⬇ATK',I:'⬇DEF',J:'🃏จั่ว',K:'🛡กันเป้า',L:'♻เก็บคืน',M:'☠ทำลาย',N:'✂กับดัก',O:'🔒ห้ามตี',P:'⚡ตีซ้ำ'};
const short=id=>{const e=ult(id),v=ICN[e.kind]||ICN.atk;if(e.ops)return[...e.ops].map(k=>PART[k]).join(' ');return`${v[0]} ${v[1]}${e.kind==='protect'?'':e.kind==='atk'?(e.amount<0?'−'+-e.amount:'+'+e.amount):e.amount}${e.kind==='draw'?' ใบ':' ทุกตัว'}`};
function page(html){back=null;const m=$('#md');m.className='on';m.innerHTML=`<div class="box arbox">${html}</div>`;return m}
const head=(t,back)=>`<div class="arhd"><button type="button" class="arbk" data-back="${back}">‹ กลับ</button><h2>${t}</h2>${t==='ลานประลอง'&&back==='lobby'?'<button type="button" class="mq" data-argd aria-label="วิธีเล่นลานประลอง">?</button>':''}</div>`;
const bindBack=m=>m.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>b.dataset.back==='lobby'?(closeM(),lobby()):home());

/* ---- guides (player review 2026-12-29): every mode says why / how / what you get; the arena explains itself before the first fight ---- */
let gdKey=null;
function gdClose(){const e=$('#mgd');if(e)e.remove();if(gdKey){document.removeEventListener('keydown',gdKey,true);gdKey=null}}
function gdOpen(title,body,foot){gdClose();const e=document.createElement('div');e.id='mgd';e.innerHTML=`<div role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3><div class="gdb">${body}</div>${foot}</div>`;
 document.body.appendChild(e);gdKey=v=>{if(v.key==='Escape'){v.stopPropagation();gdClose()}};document.addEventListener('keydown',gdKey,true);const g=e.querySelector('.gdf .g');if(g)g.focus({preventScroll:true});return e}
const row=(k,v)=>`<div class="gdr"><b>${k}</b><span>${v}</span></div>`;
const MODES={
 ar:()=>['ลานประลอง','โหมดเริ่มต้น กติกาง่าย จบในเกมเดียว เหมาะกับเล่นสนุกและเก็บการ์ด','ใช้ตัวละคร เวท และกับดัก ตีพลังชีวิต (LP) ของคู่ต่อสู้ให้หมด มีคู่หูยืนข้างสนามที่กดใช้ท่าไม้ตายได้เกมละ 1 ครั้ง',ME.freeBase===false?'ชนะบอท: สุ่มตัวละคร 1 ใบ + 10 Point (วันละไม่เกิน 100) · ชนะผู้เล่นในเกม 6 เทิร์นขึ้นไป: สุ่มตัวละคร 1 ใบ (วันละไม่เกิน 10 เกม)':'ชนะบอท: 10 Point (วันละไม่เกิน 100)'],
 ex:()=>['สอบเข้าสมรภูมิ','เรียนการ์ดทุกประเภททีละบท ผ่านแล้วเปิด PvP สมรภูมิ Story และ Bot','อ่านสั้นๆ แล้วลองสู้บอทง่ายด้วยเด็คที่เกมให้ยืม ใช้การ์ดของบทนั้นแล้วชนะ = ผ่าน มี '+VCZE.exam.LESSONS.length+' บท พร้อมแล้วจะข้ามก็ได้','เปิดโหมดที่ยังล็อกทั้งหมด'],
 st:()=>['STORY MODE','เล่นตามเนื้อเรื่องของตัวละคร ค่อยๆ เจอคู่ต่อสู้ทีละคน','เลือกเรื่องและระดับ อ่านเนื้อเรื่อง แล้วสู้ด้วยเด็คของคุณเอง แพ้แล้วจัดเด็คใหม่และลองอีกได้','ชนะ: 10 / 20 / 35 Point ตามระดับ (วันละไม่เกิน 200) · จบทั้งเรื่อง: สุ่มการ์ด 1 ใบ'],
 pvp:()=>['ONLINE PVP','สู้กับผู้เล่นจริง เลือกกติกาได้: ลานประลอง (ง่าย) หรือ สมรภูมิ (กติกาเต็ม และไต่อันดับประจำซีซัน)','เลือกกติกา แล้วกด "จับคู่ด่วน" เพื่อหาคู่ทันที หรือสร้างห้องแล้วส่งรหัสให้เพื่อน มีเวลา 90 วินาทีต่อเทิร์น','ลานประลอง: ชนะได้สุ่มตัวละคร 1 ใบ · สมรภูมิ: ชนะ 50 · แพ้ 10 Point เมื่อเล่น 6 เทิร์นขึ้นไป (วันละไม่เกิน 10 เกม) ยอมแพ้ไม่ได้ Point'],
 bot:()=>['BOT BATTLE','ฝึกมือและลองเด็คใหม่ แพ้ก็ไม่เสียอะไร','เลือกระดับง่าย / กลาง / ยาก แล้วสู้ด้วยเด็คของคุณเอง กติกาเต็มเหมือน PvP','ไม่มีรางวัลประจำ (ชนะเกมแรกของบัญชีได้ 50 Point ครั้งเดียว)'],
 dk:()=>['DECK','จัดชุดการ์ดที่จะพาไปสู้','เด็คหลักมี 40 ใบ ต้องมีตัวละคร Lv.15 อย่างน้อย 3 ใบ การ์ดซ้ำใส่ได้เท่าที่มี สูงสุด 3 ใบ ไม่อยากจัดเองกด "เติมให้ครบ"','ใช้ได้ทั้ง Story, PvP และ Bot ส่วนลานประลองมีเด็คแยก 39 ใบ + คู่หู']};
function modeHelp(k){const m=MODES[k];if(!m)return;const [t,why,how,get]=m(),e=gdOpen(t,row('เล่นทำไม',esc(why))+row('เล่นยังไง',esc(how))+row(k==='dk'?'ใช้ที่ไหน':'ได้อะไร',esc(get)),`<div class="gdf">${k==='ar'?'<button type="button" data-gx="2">ดูวิธีเล่น</button>':''}<button type="button" class="g" data-gx="1">เข้าใจแล้ว</button></div>`);
 e.onclick=v=>{const b=v.target.closest('[data-gx]');if(b&&b.dataset.gx==='2')arenaGuide();else if(b||v.target===e)gdClose()}}
const GSEEN='vcz_arena_guide',seenG=()=>{try{return localStorage.getItem(GSEEN)==='1'}catch(e){return true}},markG=()=>{try{localStorage.setItem(GSEEN,'1')}catch(e){}};
/* three short pages; `then` = start the fight afterwards (first time), both buttons lead there */
function arenaGuide(then){
 const pid=state&&state.partner,pages=[
  ['1. ตี LP ให้หมดก่อน',()=>`<div class="gdl"><span>คุณ</span><i><u style="width:100%"></u></i>100</div><div class="gdl fo"><span>คู่ต่อสู้</span><i><u style="width:12%"></u></i>→ 0</div><p>ทั้งสองฝ่ายมี LP 100 ใครเหลือ 0 ก่อนแพ้</p><p>${ME.freeBase===false?'ชนะบอทได้สุ่มตัวละคร 1 ใบ + 10 Point':'ชนะบอทได้ 10 Point'}</p>`],
  ['2. ในเทิร์นของคุณ',()=>`<ol><li><b>วางตัวละคร</b> เทิร์นละ 1 ตัว วางฟรี</li><li><b>ใช้เวท / หมอบกับดัก</b> เวทเห็นผลทันที กับดักรอทำงานตอนคู่ต่อสู้เล่น</li><li><b>โจมตี</b> สนามเขามีตัวละคร ตีตัวนั้น ถ้าว่าง ตี LP ได้ตรงๆ</li></ol><p>ความเสียหาย = ATK ของเรา − DEF ของเขา · คนเริ่มก่อนยังโจมตีไม่ได้ในเทิร์นแรก</p>`],
  ['3. คู่หูช่วยได้ อย่าลืมกด!',()=>`<div class="gdp">${pid?`<img src="${esc(img(pid))}" alt="">`:''}<div><b>${pid?esc(nm(pid)):'คู่หูของคุณ'}</b>${pid?`<p>${ultLine(pid)}</p>`:''}</div></div><p>สะสมแต้มให้ครบ 5 แล้วกดปุ่ม <b>⚡</b> ใต้รูปคู่หู ใช้ได้เกมละ 1 ครั้ง</p><div class="gdc"><span>เราโจมตี <b>+1</b></span><span>ตัวละครเราตาย <b>+2</b></span></div>`]];
 let i=0;const draw=()=>{const last=i===pages.length-1,e=gdOpen(pages[i][0],pages[i][1](),`<div class="gdt">${pages.map((x,n)=>`<i class="${n===i?'on':''}"></i>`).join('')}</div><div class="gdf"><button type="button" data-gx="0">${i?'‹ ก่อนหน้า':then?'ข้าม':'ปิด'}</button><button type="button" class="g" data-gx="1">${last?(then?'⚔ เริ่มสู้':'เข้าใจแล้ว'):'ถัดไป ›'}</button></div>`),
  done=()=>{gdClose();markG();if(then)then()};
  e.onclick=v=>{const b=v.target.closest('[data-gx]');if(!b)return;if(b.dataset.gx==='1'){if(last)done();else{i++;draw()}}else if(i){i--;draw()}else done()}};
 draw()}
const guided=f=>seenG()?f():arenaGuide(f);
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-mq],[data-argd]');if(!t)return;e.preventDefault();e.stopPropagation();if(t.dataset.mq)modeHelp(t.dataset.mq);else arenaGuide()},true);

/* New accounts (no free base cards) live in the arena until they pass the training or say they are ready. */
let flag=false;
const locked=()=>flag&&ME.ok&&ME.freeBase===false&&!ME.warReady;
/* the guide's card texts for an account that owns only what it farmed */
const words=()=>{if(ME.ok&&ME.freeBase===false){GSTEPS[1][1]='เด็คหลัก 40 ใบ ต้องมีตัวละคร Lv.15 อย่างน้อย 3 ใบ ใส่ได้เฉพาะการ์ดที่คุณมี หาเพิ่มจากการชนะบอทและสุ่ม ไม่จัดเองก็ได้ ระบบมี ⭐ เด็คมือใหม่ให้';GSTEPS[2][1]='คุณเริ่มด้วยการ์ด 40 ใบ ใบที่เหลือต้องฟาร์ม: ชนะบอทในลานประลอง สุ่มด้วย Point หรือซื้อที่ร้านค้า'}};
/* the exam card is its own thing (owner 2026-12-29): black and white until the partner is drawn, then it starts the exam */
let myPartner=null;
const drawn=s=>{document.body.classList.toggle('arstarted',!!(s&&s.started));if(s&&s.partner)myPartner=s.partner;return s};
/* partner and ultimate in every game that runs in the browser (owner 2026-12-30): mine is the one I chose, else one from my deck; the bot gets one from its deck.
   `solo`: the tutorial, where the bot follows a script and must not use an ultimate. */
window.botPartners=(g,solo)=>{if(!flag)return;(solo?[0]:[0,1]).forEach(s=>{const p=g.players[s],own=[...p.hand,...p.deck].filter(c=>c.type==='character'&&c.level===15);
 const id=s===0&&myPartner?myPartner:(own[Math.floor(Math.random()*own.length)]||{}).id;if(id)p.partner={id,name:nm(id),effect:ult(id),points:0}})};
const exam=()=>examPage();
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-arexam]');if(!b)return;e.preventDefault();
 if(!document.body.classList.contains('arstarted')){toast('สุ่มคู่หูในลานประลองก่อน แล้วจึงสอบได้');return}
 const sh=b.closest('.psh');if(sh)sh.remove();examPage()});
const guard=()=>{words();const l=locked();document.body.classList.toggle('arenalock',!!l);if(flag&&ME.ok)call('').then(drawn).catch(()=>{});if(l&&!document.body.classList.contains('ingame')&&$('#md .wel:not(.arw)')){guideDone();lobby('')}};
window.arLocked=locked;
/* Online PvP with the arena rules opens to a new player as soon as they have their cards; war PvP and the rest wait for the exam (owner 2026-12-29). */
const PVP='#pspvp,#lq,#lc,#lrl,#ljo,[data-evgo="pvp"]';   // the arena rules only: war PvP needs the exam (rulePick in play.html, and the server)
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
  `${lk?`<div class="arwar"><h3>สอบเข้าสมรภูมิ (เปิด PvP สมรภูมิ · Story · Bot)</h3><button type="button" class="g arbig" id="arex">⚔ สอบเป็นนักรบ (บท ${lessonNow()}/${VCZE.exam.LESSONS.length})<small>เรียนการ์ดทีละประเภท แล้วชนะบอท</small></button><button type="button" id="arac">บัญชีของฉัน / รหัสกู้</button></div>`:''}
  <div class="arhero"><img src="${esc(img(s.partner))}" alt=""><div><small>คู่หูของคุณ</small><b>${esc(nm(s.partner))}</b><span>${ultLine(s.partner)}</span><button type="button" id="archg">เปลี่ยนคู่หู</button></div></div>
  <div class="armodes"><button type="button" class="g arbig" id="argo">⚔ สู้บอท<small>${s.freeBase?'ชนะ = 10 Point (วันละไม่เกิน 100)':'ชนะ = สุ่มตัวละคร 1 ใบ + 10 Point (วันละไม่เกิน 100)'}</small></button><button type="button" class="arbig" id="arpvp">🤝 สู้ผู้เล่น (PvP)<small>ชนะเกม 6 เทิร์นขึ้นไป = สุ่มการ์ด (วันละไม่เกิน 10)</small></button><button type="button" class="arbig" id="ardk">🃏 จัดเด็ค<small>39 ใบ + คู่หู</small></button><button type="button" class="arbig" id="arsh">🎁 ร้านสุ่มการ์ด<small>ร้านค้า · ${s.price} Point ได้ 1 ใบ</small></button></div>
  <h3>ตัวละครของลานประลอง ${own.size}/${s.characters.length}</h3>
  <div class="argrid">${[...s.characters].sort((a,b)=>own.has(b)-own.has(a)||nm(a).localeCompare(nm(b),'th')).map(id=>tile(id,own.has(id)?'':'no')).join('')}</div>`);
 bindBack(m);$('#archg').onclick=()=>pick(s);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));
 $('#argo').onclick=e=>{const b=e.currentTarget;guided(async()=>{b.disabled=true;await battle()})};
 $('#arpvp').onclick=e=>{const b=e.currentTarget;guided(async()=>{b.disabled=true;await match()})};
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
/* for player-made rooms (play.html): the saved deck when it is legal, or {first:true} when the cards are not drawn yet */
window.arDeck=async()=>{const s=await call('');if(!s.started)return{first:true};const d=okDeck(s,saved());return d?{deck:d}:{}};
/* an invited player who has no cards yet draws them, then goes on to the room */
let pend=null;window.arFirst=code=>{pend=code||null;toast('สุ่มการ์ดก่อน แล้วไปต่อได้เลย');home()};window.arMatch=()=>guided(()=>match());
/* the war deck editor, with the partner on top and everything the arena cannot use greyed out */
async function arenaDeck(){
 let s;try{s=await call('')}catch(e){toast(e.message);return}
 if(!s.started){home();return}
 const pool=poolOf(s),have=haveOf(s),size=VCZE.arena.ARENA_DECK,cap=id=>pool.has(id)?Math.max(0,Math.min(3,have(id))):0;
 const list=()=>[...pool.keys()].filter(id=>cap(id)>0);
 const ar={size,partner:s.partner,ok:c=>usable(c),cap,
  head:(ids,el)=>{const bad=VCZE.arena.arenaDeckProblem(ids,pool,have);
   el.innerHTML=`<div class="ardh"><img src="${esc(img(s.partner))}" alt=""><div><b>คู่หู: ${esc(nm(s.partner))}</b><small>${esc(E.ultText(ult(s.partner)))}</small></div><button type="button" class="g" id="arsave">บันทึก</button><button type="button" id="archg">เปลี่ยน</button></div><div class="ardcnt" id="arcnt">${ids.length}/${size} ใบ + คู่หู 1</div>`;
   el.querySelector('#archg').onclick=()=>arPart.pick(p=>ar.repick(p,ids));const sv=el.querySelector('#arsave');sv.disabled=!!bad;sv.title=bad||'';sv.onclick=()=>ar.save(ids)},
  fill:cnt=>{const total=()=>Object.values(cnt).reduce((a,b)=>a+b,0),ids=list(),chars=ids.filter(id=>pool.get(id).type==='character'),sup=ids.filter(id=>pool.get(id).type!=='character');
   for(const [from,upto] of [[chars,20],[sup,size],[chars,size]])for(let r=1;r<=3;r++)for(const id of from){if(total()>=upto)break;if((cnt[id]||0)<Math.min(r,cap(id)))cnt[id]=(cnt[id]||0)+1}},
  save:ids=>{const bad=VCZE.arena.arenaDeckProblem(ids,pool,have);if(bad){toast(bad);return}try{localStorage.setItem(DKEY,JSON.stringify(ids))}catch(e){}toast('บันทึกเด็คลานประลองแล้ว');home()},
  /* a new partner while editing: the cards chosen so far stay; only copies now standing beside the board leave the deck */
  repick:(p,ids)=>{s.partner=ar.partner=p;const n={},left=ids.filter(id=>(n[id]=(n[id]||0)+1)<=cap(id));deckEditor({id:null,name:'เด็คลานประลอง',cards:left,evo:[]},null,ar);if(left.length<ids.length)toast('คู่หูออกจากเด็คแล้ว เติมการ์ดให้ครบอีก '+(size-left.length)+' ใบ')},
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
  `<button type="button" class="g arbig" id="arok">${s.freeBase?'🎲 สุ่มคู่หู':'🎲 สุ่มการ์ด 40 ใบ'}</button>
  <p class="arsub">${s.freeBase?'สุ่มตัวละครมายืนข้างสนามเป็นคู่หูของคุณ':'สุ่มครั้งเดียว ได้การ์ด 40 ใบ แล้วเลือกคู่หูจากตัวละครที่สุ่มได้'}</p>
  <p class="arsub">คู่หูมีท่าไม้ตายติดตัว · โจมตี +1 แต้ม ตัวละครเราตาย +2 แต้ม ครบ 5 กดใช้ได้ เกมละ 1 ครั้ง</p>${locked()?'<p class="arsub">⚔ สุ่มแล้วเล่น PvP ลานประลองได้เลย · PvP สมรภูมิ Story และ Bot ต้องสอบก่อน: สุ่ม แล้วปุ่ม "สอบเข้าสมรภูมิ" จะอยู่บนสุดของหน้าลานประลอง</p>':''}`);
 bindBack(m);const ok=$('#arok');
 if(s.freeBase){const c=document.createElement('button');c.type='button';c.id='archoose';c.className='arbig';c.textContent='👤 เลือกคู่หูเอง';ok.after(c);c.onclick=()=>choose(s)}
 ok.onclick=async()=>{ok.disabled=true;try{const r=await call('/start','POST');drawn({started:true});await refreshMe();if(s.freeBase)reveal(r.partner,r.cards);else pickDrawn(r.cards,()=>{const c=pend;pend=null;if(c)joinRoom(c);else home()})}catch(e){toast(e.message);ok.disabled=false}}}

/* A new player draws first, then names the partner from the characters they drew (owner 2027-01-01). The server's /start
   has already put one in that place, so closing the page here still leaves a partner that can be changed later. */
function pickDrawn(cards,done){
 const n=new Map();cards.forEach(id=>n.set(id,(n.get(id)||0)+1));const ids=[...n.keys()];
 const chars=ids.filter(id=>card(id).type==='character'),rest=ids.filter(id=>card(id).type!=='character');
 const t=id=>tile(id).replace('</span>',n.get(id)>1?` ×${n.get(id)}</span>`:'</span>');
 const m=page(`<div class="arhd"><h2>เลือกคู่หูของคุณ</h2></div>
  <div class="ardkbar"><p class="arult" id="arult">แตะตัวละครที่สุ่มได้ เพื่อดูท่าไม้ตาย</p><button type="button" class="g arbig" id="arin" disabled>${pend?'ใช้คู่หูนี้ แล้วไปห้องของเพื่อน':'ใช้คู่หูนี้'}</button></div>
  <div class="argrid" id="arpk">${chars.map(t).join('')}</div>${rest.length?`<h3>การ์ดอื่นที่สุ่มได้ (รวม ${cards.length} ใบ)</h3><div class="argrid" id="arrest">${rest.map(t).join('')}</div>`:''}`);
 let p=null;const ok=m.querySelector('#arin');
 m.querySelectorAll('#arrest .artl').forEach(b=>b.onclick=()=>look(b.dataset.id));
 m.querySelectorAll('#arpk .artl').forEach(b=>b.onclick=()=>{p=b.dataset.id;m.querySelectorAll('#arpk .artl').forEach(x=>x.classList.toggle('on',x===b));$('#arult').innerHTML=`<b>${esc(nm(p))}</b> ${ultLine(p)}`;ok.disabled=false});
 ok.onclick=async()=>{ok.disabled=true;try{await call('/partner','PUT',{partner:p});drawn({started:true,partner:p});done(p)}catch(e){toast(e.message);ok.disabled=false}}}
/* First screen of a brand new player while the arena is on: draw, choose the partner, then play or learn. */
window.arWelcome=()=>{if(!document.body.classList.contains('arenaon')||!ME.ok||ME.freeBase!==false)return false;
 const box=h=>{const m=$('#md');m.className='on gdv';m.innerHTML=`<div class="box gdb wel arw" style="text-align:center"><img class="gdl" src="/assets/lobby/ui/logo-landscape.webp" alt="VAreCrazy Card Battle">${h}</div>`};
 const later=()=>{const b=$('#gsk');if(b)b.onclick=()=>{guideDone();lobby('')}};
 const play=p=>{box(`<h3>คู่หูของคุณคือ ${esc(nm(p))}</h3><img class="arwpic" src="${esc(img(p))}" alt=""><div class="wga"><button class="g" id="wpl">▶ เล่นเลย</button><button id="gtu">📖 สอนเล่น (≈3 นาที)</button><button class="r" id="gsk">ไว้ทีหลัง</button></div>`);
  const go=()=>{guideDone();lrnSet({stage:1,partner:p})};$('#wpl').onclick=()=>{go();closeM();start()};$('#gtu').onclick=()=>{go();TUT.begin()};later()};
 box(`<h3>สุ่มการ์ดก่อนเริ่มเล่น</h3><p>ได้การ์ด 40 ใบ แล้วเลือกคู่หูจากตัวละครที่สุ่มได้</p><div class="wga"><button class="g" id="wdr">🎲 สุ่มการ์ด 40 ใบ</button><button class="r" id="gsk">ไว้ทีหลัง</button></div>`);later();
 $('#wdr').onclick=async()=>{const b=$('#wdr');b.disabled=true;try{const s=await call('');const cards=s.started?s.cards:(await call('/start','POST')).cards;drawn({started:true});await refreshMe();pickDrawn(cards,play)}catch(e){toast(e.message);b.disabled=false}};
 return true};

function reveal(partner,cards){
 const n=new Map();cards.forEach(id=>n.set(id,(n.get(id)||0)+1));
 const ids=[...n.keys()].sort((a,b)=>(card(a).type!=='character')-(card(b).type!=='character'));
 const m=page(`<button type="button" class="g arbig" id="arin">${pend?'ไปที่ห้องของเพื่อน':'เข้าลานประลอง'}</button>
  <div class="arget new"><small>คู่หูของคุณ</small><img src="${esc(img(partner))}" alt=""><b>${esc(nm(partner))}</b><span>${ultLine(partner)}</span></div>
  ${cards.length?`<h3>ได้การ์ด ${cards.length} ใบ</h3><div class="argrid">${ids.map(id=>tile(id).replace('</span>',n.get(id)>1?` ×${n.get(id)}</span>`:'</span>')).join('')}</div>`:''}`);
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>look(b.dataset.id));$('#arin').onclick=()=>{const c=pend;pend=null;if(c)joinRoom(c);else home()}}

/* accounts from before the arena have every character, so they may name their partner (owner 2026-12-29). The server only
   draws at the start: draw, then put the chosen one in its place. */
function choose(s){
 let p=null;
 const m=page(head('เลือกคู่หู','home')+
  `<div class="ardkbar"><p class="arult" id="arult">แตะตัวละครเพื่อดูท่าไม้ตาย</p><button type="button" class="g arbig" id="arok" disabled>ใช้คู่หูนี้</button></div>
  <div class="argrid">${s.characters.map(id=>tile(id)).join('')}</div>`);
 bindBack(m);const ok=$('#arok');
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>{p=b.dataset.id;m.querySelectorAll('.artl').forEach(x=>x.classList.toggle('on',x===b));$('#arult').innerHTML=ultLine(p);ok.disabled=false});
 ok.onclick=async()=>{ok.disabled=true;try{await call('/start','POST').catch(e=>{if(!/เริ่มลานประลองไปแล้ว/.test(e.message))throw e});drawn({started:true});await call('/partner','PUT',{partner:p});await refreshMe();home()}catch(e){toast(e.message);ok.disabled=false}}}

/* later: the partner can be changed to an owned character; the confirm button stays on top */
function pick(s){
 let p=s.partner;
 const m=page(head('เปลี่ยนคู่หู','home')+
  `<div class="ardkbar"><p class="arult" id="arult">${ultLine(p)}</p><button type="button" class="g arbig" id="arok">ใช้คู่หูนี้</button></div>
  <p class="arsub">เลือกได้จากตัวละครที่คุณมี</p><div class="argrid">${s.owned.map(id=>tile(id,id===p?'on':'')).join('')}</div>`);
 bindBack(m);const ok=$('#arok');
 m.querySelectorAll('.artl').forEach(b=>b.onclick=()=>{p=b.dataset.id;m.querySelectorAll('.artl').forEach(x=>x.classList.toggle('on',x===b));$('#arult').innerHTML=ultLine(p)});
 ok.onclick=async()=>{ok.disabled=true;try{await call('/partner','PUT',{partner:p});home()}catch(e){toast(e.message);ok.disabled=false}}}

/* the partner on every deck page (owner 2026-12-30): a row on the deck list and the deck editor, a chip in the compact view.
   The chooser lies over the page, so a deck that is not saved yet is kept. One partner per player, kept by the server. */
let PS=null;
function drawPart(){const s=PS;if(!s)return;const id=s.partner;
 document.querySelectorAll('[data-ptb]').forEach(el=>{el.hidden=false;el.innerHTML=`${id?`<img src="${esc(img(id))}" alt="">`:''}<div><b>🤝 คู่หู: ${id?esc(nm(id)):'ยังไม่ได้เลือก'}</b><small>${id?'⚡ '+esc(E.ultText(ult(id))):'ตัวละครที่ยืนข้างสนาม มีท่าไม้ตายติดตัว'}</small><small>ใช้กับทุกเด็ค ทุกโหมด</small></div><button type="button">${id?'เปลี่ยนคู่หู':'เลือกคู่หู'}</button>`;el.querySelector('button').onclick=()=>arPart.pick()});
 document.querySelectorAll('.kpt').forEach(el=>{el.hidden=false;el.setAttribute('aria-label',id?'เปลี่ยนคู่หู ตอนนี้คือ '+nm(id):'เลือกคู่หู');el.innerHTML=`${id?`<img src="${esc(img(id))}" alt="">`:'🤝'}<span>คู่หู${id?': '+esc(nm(id)):''}</span>`})}
window.arPart=()=>{if(!ME.ok||!document.body.classList.contains('arenaon'))return;drawPart();call('').then(s=>{PS=drawn(s);drawPart()}).catch(()=>{})};
arPart.pick=async done=>{let s;try{s=PS=await call('')}catch(e){toast(e.message);return}
 if(!s.started&&!s.freeBase){const k=document.querySelector('#dkc');if(k)k.remove();home();return}   // the cards are drawn first
 const old=document.querySelector('#pkp');if(old)old.remove();
 let p=s.partner;const o=document.createElement('div');o.id='pkp';o.setAttribute('role','dialog');o.setAttribute('aria-label','เลือกคู่หู');
 o.innerHTML=`<div><div class="pkh"><button type="button" class="r" data-c>‹ กลับ</button><b>เลือกคู่หู</b><button type="button" class="g" data-ok>ใช้คู่หูนี้</button></div><p class="arult">${p?ultLine(p):'แตะตัวละครเพื่อดูท่าไม้ตาย'}</p><input type="search" placeholder="🔍 ค้นหาชื่อตัวละครที่มี" aria-label="ค้นหาตัวละคร" autocomplete="off"><div class="argrid">${(s.started?s.owned:s.characters).slice().sort((a,b)=>(b===p)-(a===p)||nm(a).localeCompare(nm(b),'th')).map(id=>tile(id,id===p?'on':'')).join('')}</div></div>`;
 document.body.appendChild(o);const ok=o.querySelector('[data-ok]');
 o.querySelector('input').oninput=e=>{const q=e.target.value.trim().toLowerCase();o.querySelectorAll('.artl').forEach(b=>b.style.display=(nm(b.dataset.id)+' '+b.dataset.id).toLowerCase().includes(q)?'':'none')};
 o.querySelectorAll('.artl').forEach(b=>b.onclick=()=>{p=b.dataset.id;o.querySelectorAll('.artl').forEach(x=>x.classList.toggle('on',x===b));o.querySelector('.arult').innerHTML=ultLine(p)});
 o.querySelector('[data-c]').onclick=()=>o.remove();
 ok.onclick=async()=>{if(!p){toast('แตะเลือกตัวละครก่อน');return}if(s.started&&p===s.partner){o.remove();return}ok.disabled=true;
  try{if(!s.started){await call('/start','POST').catch(e=>{if(!/เริ่มลานประลองไปแล้ว/.test(e.message))throw e});drawn({started:true});await refreshMe()}
   await call('/partner','PUT',{partner:p});PS=drawn({...s,started:true,partner:p});o.remove();if(done)done(p);else drawPart();toast('คู่หูของคุณคือ '+nm(p))}catch(e){toast(e.message);ok.disabled=false}}};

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
  ${c?`<div class="arget"><button type="button" id="ardraw"><img src="/assets/card-back.jpg" alt=""><b>🎴 แตะเพื่อสุ่มการ์ด</b></button></div>`:`<p class="arsub">${!pvp?'ชนะบอทจะได้สุ่มการ์ดตัวละคร 1 ใบ':w&&res.capped?'วันนี้ได้การ์ดจาก PvP ลานประลองครบแล้ว (วันละ 10 เกม และคู่เดิม 3 เกม)':w?'เกมสั้นกว่า 6 เทิร์น จึงไม่ได้สุ่มการ์ด':'ชนะผู้เล่นจะได้สุ่มการ์ด 1 ใบ'}</p>`}
  ${w&&!pvp?`<p class="arsub">${res.points?`+${res.points} Point`:'Point จากการชนะบอทวันนี้เต็ม 100 แล้ว'}</p>`:''}
  <div id="rmx"></div>${ON.arena.room?'':'<button type="button" class="g arbig" id="aragain">สู้อีกครั้ง</button>'}<div class="acts"><button type="button" id="arhome">กลับลานประลอง</button>${locked()?'':'<button type="button" id="arlob">ไปที่ Lobby</button>'}</div>`);
 if($('#aragain'))$('#aragain').onclick=()=>{stLeave();pvp?match():battle()};else rmRender();$('#arhome').onclick=()=>{stLeave();home()};const lb=$('#arlob');if(lb)lb.onclick=()=>{stLeave();lobby()};
 m.querySelector('.arbox').classList.add('arend');if(c)drawTap(m,c)}
/* the player draws the card (owner 2027-01-02): the server has already given it, the tap only turns it over; the other buttons wait */
function drawTap(m,c){
 const box=m.querySelector('.arbox'),slot=m.querySelector('.arget'),src=img(c.id),pre=new Image();pre.src=src;box.classList.add('arwait');
 m.querySelector('#ardraw').onclick=()=>{box.classList.remove('arwait');slot.classList.add('drawn');if(!c.dup)slot.classList.add('new');
  slot.innerHTML=`<img src="${esc(src)}" alt=""><b>${esc(nm(c.id)||c.name)}</b><span>${c.dup?(c.refund?`มีแล้ว เปลี่ยนเป็น +${c.refund} Point`:ME.freeBase!==false?'คุณมีตัวละครนี้แล้ว':'มีแล้ว (Point จากการ์ดซ้ำวันนี้เต็ม 200 แล้ว)'):'✨ การ์ดใหม่!'}</span>`}}

/* a bubble beside the button, each once per browser: what it is (first battle), and when it can be pressed */
let tipT=0;
function tipOff(){clearTimeout(tipT);const e=$('#ultt');if(e)e.remove()}
function tip(key,html,ms){if(TUT.active())return;try{if(localStorage.getItem(key))return;localStorage.setItem(key,'1')}catch(e){return}
 tipOff();const b=$('#ultb');if(!b)return;const r=b.getBoundingClientRect(),e=document.createElement('div');e.id='ultt';e.setAttribute('role','status');e.innerHTML=html;document.body.appendChild(e);
 e.style.left=Math.max(6,Math.min(innerWidth-e.offsetWidth-6,r.right+8))+'px';e.style.top=Math.max(6,Math.min(innerHeight-e.offsetHeight-6,r.top))+'px';tipT=setTimeout(tipOff,ms)}
/* the other side's partner: who it is and how close its ultimate is; nothing to press (owner 2026-12-30) */
function foeHud(){
 const old=$('#ptnf');if(old)old.remove();
 const p=G&&G.winner===null&&G.players[1].partner;if(!p||!document.body.classList.contains('ingame'))return;
 const el=document.createElement('div');el.id='ptnf';
 el.innerHTML=`<button type="button" class="arpic" aria-label="ดูความสามารถของคู่หูฝ่ายตรงข้าม"><img src="${esc(img(p.id))}" alt=""><em>ℹ</em></button><b>${esc(nm(p.id))}</b>${p.used?'<i class="arused">ใช้แล้ว</i>':`<i>${[1,2,3,4,5].map(i=>`<u class="${i<=p.points?'on':''}"></u>`).join('')}</i>`}`;
 /* It lives inside the board, like mine, so pop-ups cover it. Sideways the board is a scaled canvas: measure the enemy's LP box on screen
  and turn that back into the board's own pixels. */
 const app=$('#app');app.appendChild(el);
 const lp=innerWidth>innerHeight&&$('#app [data-z="lp"][data-s="1"]');
 if(lp){const a=app.getBoundingClientRect(),k=a.width/(app.offsetWidth||a.width),r=lp.getBoundingClientRect(),size=Math.round(Math.min(56,Math.max(34,innerHeight*.11))/k);
  const menu=document.getElementById('mlg'),edge=menu&&menu.getBoundingClientRect().width?menu.getBoundingClientRect().left:innerWidth;   // short screens: keep left of the side menu
  el.classList.add('land');el.style.left=Math.round((Math.min(r.left,edge-70*k)-a.left)/k)+'px';el.style.top=Math.round((r.bottom+8-a.top)/k)+'px';el.querySelector('img').style.cssText=`width:${size}px;height:${size}px`}
 el.querySelector('.arpic').onclick=()=>detail({id:p.id},'p',0,true)}
/* partner badge in the battle */
function hud(){
 const old=$('#ptn');if(old)old.remove();
 const p=G&&G.winner===null&&G.players[0].partner;if(!p||!document.body.classList.contains('ingame')){tipOff();return}
 const ready=!p.used&&p.points>=5,my=G.active===0&&!G.pending&&!(ON&&ON.spec),el=document.createElement('div');el.id='ptn';if(ready&&my)el.className='rdy';
 el.innerHTML=`<button type="button" class="arpic" aria-label="ดูความสามารถของคู่หู"><img src="${esc(img(p.id))}" alt=""><em>ℹ</em></button><div><b>${esc(nm(p.id))}</b>${p.used?'<i class="arused">ใช้แล้ว</i>':`<i>${[1,2,3,4,5].map(i=>`<u class="${i<=p.points?'on':''}"></u>`).join('')}</i>`}</div>${p.used?'':`<button type="button" id="ultb" class="${ready&&my?'':'off'}" aria-label="ท่าไม้ตายคู่หู ${ready?'พร้อมใช้':`${+p.points} จาก 5 แต้ม`}">⚡ ${ready?(my?'ใช้':'รอ'):`${+p.points}/5`}<small>ท่าไม้ตาย</small></button>`}`;
 $('#app').appendChild(el);
 el.querySelector('.arpic').onclick=()=>detail({id:p.id},'p',0,true);   // the partner's card: stats, ability and its ultimate
 const b=el.querySelector('#ultb');if(b)b.onclick=()=>{if(!ready||!my){toast(ready?'ท่าไม้ตายพร้อมแล้ว กดใช้ได้ในเทิร์นของคุณ':`ท่าไม้ตายต้องมี 5 แต้ม ตอนนี้ ${p.points} · โจมตี +1 · ตัวละครเราตาย +2`);return}if(ON){if(!ON.busy){tipOff();b.disabled=true;sendAct({t:'ult'})}}else{tipOff();go({t:'ult'})}};
 if(ready&&my)tip('vcz_ult_tip2','<b>⚡ ท่าไม้ตายพร้อมแล้ว!</b><br>กดปุ่มที่คู่หูได้เลย ใช้ได้เกมละ 1 ครั้ง',9000);else if(b&&my)tip('vcz_ult_tip1','<b>⚡ ท่าไม้ตายคู่หู</b><br>ครบ 5 แต้มแล้วกดปุ่มนี้',7000)}
const _r=render;render=function(){const x=_r.apply(this,arguments);try{foeHud();hud();if(G&&G.winner===null)ended='';if(ON&&ON.arena&&G&&G.winner!==null)end()}catch(e){console.error(e)}return x};
/* a game resumed after a reload was drawn before this file arrived: put the partners on it now */
if(typeof G!=='undefined'&&G&&document.body.classList.contains('ingame'))try{foeHud();hud()}catch(e){console.error(e)}

/* collection: mark what cannot be used in this mode */
const _c=collection;collection=function(){const x=_c.apply(this,arguments);try{if(locked())document.querySelectorAll('#md .cgrid [data-cd]').forEach(e=>{if(!usable(card(e.dataset.cd))&&!e.querySelector('.arlk')){e.classList.add('arx');const s=document.createElement('em');s.className='arlk';s.textContent='ใช้ได้ในสมรภูมิ';e.appendChild(s)}})}catch(e){}return x};

document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-arena]');if(b){e.preventDefault();const s=b.closest('.psh');if(s)s.remove();home()}});
/* a locked account's lobby is the arena; a brand new one is asked once, on arrival, to draw (owner 2027-01-01) */
const _wc=welcome;welcome=function(){if(locked()){const once=!guideSeen();guideDone();if(once)call('').then(s=>{drawn(s);if(!s.started&&!document.body.classList.contains('ingame')&&!$('#md .psh')&&/\b(lbc|lbv|pvl)\b/.test($('#md').className))arWelcome()}).catch(()=>{});return}return _wc.apply(this,arguments)};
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
 G=E.createGame([mm,bm],BKEY%1e9,0,{storyLinks:n>=8?VCZE.story:[],fusionPairs:PAIRS,interactive:true,manualSkill:true,cfg:X.examCfg(n,BOTCFG||undefined),extras:n>=6?[formsOf(chainsOf(mm),false),formsOf(chainsOf(bm),false)]:[[],[]]});botPartners(G);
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
