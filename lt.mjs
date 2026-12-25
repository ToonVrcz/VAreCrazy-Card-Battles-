const BASE='https://dzwxsshjlcmbmkgaddhx.supabase.co/functions/v1/api/api/play', SEC=+process.env.SEC||60, STAGES=(process.argv[2]||'20,50,100,200').split(',').map(Number);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let M; const reset=()=>M={t:{},err:{},bytes:0,n:0};
async function call(kind,method,path,token,body){const t0=performance.now();
  try{const r=await fetch(BASE+path,{method,headers:{'content-type':'application/json','x-region':'ap-southeast-1',...(token?{authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
    const txt=await r.text();M.n++;M.bytes+=txt.length;(M.t[kind]??=[]).push(performance.now()-t0);let j={};try{j=JSON.parse(txt)}catch{}
    if(!r.ok){const k=kind+' '+r.status+' '+(j.error||txt.slice(0,80));M.err[k]=(M.err[k]||0)+1;return null}return j;
  }catch(e){M.n++;const k=kind+' '+e.name;M.err[k]=(M.err[k]||0)+1;return null}}
async function pair(){const a=await call('create','POST','/rooms',null,{});if(!a)return null;const b=await call('join','POST',`/rooms/${a.code}/join`,null,{});if(!b)return null;
  await call('ready','POST',`/rooms/${a.code}/ready`,b.token,{ready:true});if(!await call('start','POST',`/rooms/${a.code}/start`,a.token,{}))return null;return{code:a.code,tokens:[a.token,b.token]}}
async function player(code,token,end){let ver=-1,game=null,seat=0,nextAct=Date.now()+2000+Math.random()*5000;
  const take=v=>{if(!v)return;ver=v.version;seat=v.seat;if(v.game)game=v.game};await sleep(Math.random()*1500);
  while(Date.now()<end){const t0=Date.now(),v=await call('poll','GET',`/rooms/${code}?since=${ver}`,token);take(v);if(v?.status==='finished')return;
    if(game&&Date.now()>nextAct&&(game.pending?game.pending.responder:game.active)===seat){const r=await call('act','POST',`/rooms/${code}/act`,token,{action:{t:game.pending?'pass':'next'}});take(r?.view);nextAct=Date.now()+4000+Math.random()*4000}
    await sleep(Math.max(0,1500-(Date.now()-t0)))}}
const pct=(a,p)=>Math.round(a[Math.min(a.length-1,Math.floor(a.length*p))]);
for(const players of STAGES){reset();const rooms=[];
  for(let i=0;i<players/2;i+=5){const r=await Promise.all(Array.from({length:Math.min(5,players/2-i)},pair));rooms.push(...r.filter(Boolean))}
  const setup=M;reset();const t0=Date.now(),end=t0+SEC*1000;await Promise.all(rooms.flatMap(r=>r.tokens.map(tk=>player(r.code,tk,end))));
  const secs=(Date.now()-t0)/1000,errs=Object.values(M.err).reduce((a,b)=>a+b,0);
  const stat=Object.fromEntries(Object.entries(M.t).map(([k,a])=>{a.sort((x,y)=>x-y);return[k,{n:a.length,p50:pct(a,.5),p95:pct(a,.95),p99:pct(a,.99),max:Math.round(a.at(-1))}]}));
  console.log(JSON.stringify({players,rooms:rooms.length,rps:+(M.n/secs).toFixed(1),errors:errs,errPct:+(100*errs/Math.max(1,M.n)).toFixed(2),kBperReq:+(M.bytes/Math.max(1,M.n)/1024).toFixed(1),stat,err:M.err,setupErr:setup.err}));
  if(errs/Math.max(1,M.n)>0.2||rooms.length<players/4){console.log('STOP: too many errors');break}await sleep(5000)}
console.log('DONE');
