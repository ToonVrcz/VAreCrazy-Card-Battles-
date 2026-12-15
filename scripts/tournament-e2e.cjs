// Local-only browser check of the Tournament UI (scripts/playtest-server.ts, in-memory DB). Never touches production.
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8803, BASE = `http://127.0.0.1:${PORT}`; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const api = async (path, key, method = 'GET', body) => { const r = await fetch(BASE + '/api/play' + path, { method, headers: { 'content-type': 'application/json', 'x-tournament-preview': '1', ...(key ? { 'x-player-key': key } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const keys = []; for (let i = 0; i < 4; i++) keys.push((await api('/profile', null, 'POST', { name: 'ผู้เล่น' + i })).j.key);
    const mk = async (key, vp, tour = true) => { const c = await br.newContext({ ...devices['Pixel 5'], ...(vp ? { viewport: vp } : {}) }); await c.addInitScript(k => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_pk', k); } catch (e) {} }, key); const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 120))); await p.goto(BASE + '/play' + (tour ? '?tournament=1' : '')); await p.waitForFunction(() => typeof tourneyList === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); return p; };
    // flag OFF in the local DB: without ?tournament=1 the entrance must be hidden
    const g = await mk(keys[0], null, false); await g.evaluate(() => { try { localStorage.removeItem('vcz_tourney_on'); } catch (e) {} }); await g.reload(); await g.waitForFunction(() => document.body.innerText.length > 40);
    ok('flag OFF + no preview: tournament entrance hidden', await g.evaluate(() => [...document.querySelectorAll('[data-tourney],.tn-ent')].every(b => b.offsetParent === null)));
    const p = await mk(keys[0]);
    await p.evaluate(() => tourneyList()); await p.waitForSelector('#tnv .tn-hub', { timeout: 15000 }); ok('hub opens with ?tournament=1', true); await p.screenshot({ path: '/tmp/tn-hub-portrait.png' });
    await p.evaluate(() => tourneyCreate()); await p.waitForSelector('#tnv .tn-form', { timeout: 10000 });
    ok('create form shows plan + time estimate', /รอบ/.test(await p.innerText('#tnv')) && (await p.locator('#tnv .tn-plan').count()) === 1);
    await p.selectOption('#tnv select >> nth=0', '4'); await p.fill('#tnv input', 'ศึกทดสอบ'); await p.screenshot({ path: '/tmp/tn-create-portrait.png' });
    await p.click('#tnv .tn-go'); await p.waitForSelector('#tnv .tn-bk', { timeout: 15000 }); await p.waitForTimeout(800);
    ok('friendly room created, lobby shows room name', /ศึกทดสอบ/.test(await p.innerText('#tnv')));
    const list = (await api('/tournaments', keys[0])).j; const t = list.tournaments.find(x => x.name === 'ศึกทดสอบ'); ok('room is listed by the API', !!t);
    for (const k of keys.slice(1)) { const r = await api('/tournaments/' + t.id + '/register', k, 'POST', {}); ok('player joins room by API', r.s === 200 || r.s === 201, 'status ' + r.s); }
    await p.waitForTimeout(3500); await p.screenshot({ path: '/tmp/tn-lobby-portrait.png' });
    const body = await p.innerText('#tnv'); ok('lobby shows the 4 players after others joined (poll)', keys.every((_, i) => body.includes('ผู้เล่น' + i)) || /4\s*\/\s*4/.test(body));
    ok('no horizontal overflow (portrait)', (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(600); await p.screenshot({ path: '/tmp/tn-lobby-landscape.png' });
    ok('no horizontal overflow (landscape)', (await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    await p.evaluate(() => { tnClose(); tourneyList('', 'friendly'); }); await p.waitForTimeout(800); ok('friendly tab lists the room', /ศึกทดสอบ/.test(await p.innerText('#tnv')));
    await p.evaluate(() => tourneyList('', 'hall')); await p.waitForTimeout(800); ok('hall tab renders with empty-state text', /ยังไม่มี Season|Season/.test(await p.innerText('#tnv')));
    await p.evaluate(() => tourneyList('', 'rules')); await p.waitForTimeout(500); ok('rules tab renders', (await p.innerText('#tnv')).length > 80);
    ok('no JS errors', errs.length === 0, errs.join(' | '));
  } catch (e) { console.log('CRASH', e.message.split('\n')[0]); out.push(false); }
  finally { srv.kill(); await br.close().catch(() => {}); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
