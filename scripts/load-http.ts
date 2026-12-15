// HTTP load test for a STAGING deployment (never production). 100 guest players -> 50 rooms, each seat polls every 1.5 s like the real client.
// Usage: BASE=https://<staging-host> PLAYERS=100 SECONDS=120 npx tsx scripts/load-http.ts
// Refuses the production host. Creates guest profiles (limit: 300 profiles / 10 min on the target) and rooms there; use a throw-away database.
const BASE = (process.env.BASE ?? '').replace(/\/$/, ''), N = Number(process.env.PLAYERS ?? 100), SECONDS = Number(process.env.SECONDS ?? 120), POLL = 1500;
if (!BASE) throw new Error('set BASE=https://<staging host>');
if (/varecrazy-card-battles\.vercel\.app|jcjqooeckoapoikcwpet/.test(BASE)) throw new Error('refusing to load-test production');
const lat: Record<string, number[]> = { poll: [], act: [], setup: [] }; const codes: Record<string, number> = {}; let polls = 0, acts = 0;
async function call(kind: string, method: string, path: string, opt: { key?: string; token?: string; body?: unknown } = {}) {
  const s = performance.now();
  try {
    const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(opt.key ? { 'x-player-key': opt.key } : {}), ...(opt.token ? { authorization: 'Bearer ' + opt.token } : {}) }, body: opt.body ? JSON.stringify(opt.body) : undefined });
    const t = await r.text(); lat[kind].push(performance.now() - s); const k = `${kind} ${r.status}`; codes[k] = (codes[k] ?? 0) + 1;
    let j: any = null; try { j = JSON.parse(t); } catch { /* not json */ } return { status: r.status, json: j };
  } catch (e) { lat[kind].push(performance.now() - s); codes[`${kind} NETERR`] = (codes[`${kind} NETERR`] ?? 0) + 1; return { status: 0, json: null }; }
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
type P = { key: string; token?: string; code?: string; seat?: number };
async function pair(a: P, b: P) {
  const c = (await call('setup', 'POST', '/api/play/rooms', { key: a.key, body: { public: false } })).json; if (!c?.code) return false;
  a.code = b.code = c.code; a.token = c.token;
  const j = (await call('setup', 'POST', `/api/play/rooms/${c.code}/join`, { key: b.key, body: {} })).json; if (!j?.token) return false; b.token = j.token;
  await call('setup', 'POST', `/api/play/rooms/${c.code}/ready`, { token: b.token, body: { ready: true } });
  return (await call('setup', 'POST', `/api/play/rooms/${c.code}/start`, { token: a.token })).status === 200;
}
async function loop(p: P, stop: number) {
  await sleep(Math.random() * POLL); let since = -1, n = 0;
  while (Date.now() < stop) {
    const r = await call('poll', 'GET', `/api/play/rooms/${p.code}?since=${since}`, { token: p.token }); polls++;
    if (r.json?.version !== undefined) since = r.json.version; if (r.json?.status === 'finished') return;
    if (++n % 3 === 0) { acts++; await call('act', 'POST', `/api/play/rooms/${p.code}/act`, { token: p.token, body: { action: { t: 'next' } } }); }   // "not your turn" answers are expected and still measure the write path
    await sleep(POLL);
  }
}
const ps: P[] = [];
for (let i = 0; i < N; i++) { const r = await call('setup', 'POST', '/api/play/profile', { body: { name: 'load' + i } }); const key = r.json?.key ?? r.json?.profileKey ?? r.json?.secret; if (key) ps.push({ key }); await sleep(50); }
console.log(`profiles created: ${ps.length}/${N}`);
const paired: P[] = []; for (let i = 0; i + 1 < ps.length; i += 2) if (await pair(ps[i], ps[i + 1])) paired.push(ps[i], ps[i + 1]);
console.log(`players in started rooms: ${paired.length}`);
const stop = Date.now() + SECONDS * 1000; await Promise.all(paired.map(p => loop(p, stop)));
const pct = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(0) : '-'; };
for (const k of ['setup', 'poll', 'act']) console.log(`${k}: n=${lat[k].length} p50=${pct(lat[k], .5)}ms p95=${pct(lat[k], .95)}ms p99=${pct(lat[k], .99)}ms`);
console.log('status codes:', JSON.stringify(codes), `polls/s=${(polls / SECONDS).toFixed(1)}`);
