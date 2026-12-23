// Local only: an online match on a slow connection (every room request is held back). How long until your own action shows, is there a
// sign it was sent, and is a second tap ignored? Usage: PORT=8836 node scripts/act-delay-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8836, BASE = `http://127.0.0.1:${PORT}`, LAG = 600;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [];
    const open = async () => {
      const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true })).newPage();
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', async r => { if (/rooms/.test(r.url()) && r.request().method() === 'POST') console.error('dbg POST', r.url().split('/api/play')[1], r.status(), (await r.text().catch(() => '')).slice(0, 120)); });page.on('console', m => m.text().startsWith('POLL') && errors.push(m.text()));
      page.on('console', m => m.type() === 'error' && console.error('console', m.text().slice(0, 200)));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch {} });
      await page.goto(`${BASE}/play`); await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      return page;
    };
    const a = await open(), b = await open();
    await a.evaluate(() => quickMatch()); await a.waitForFunction(() => ON && ON.code, null, { timeout: 15000 });
    await b.evaluate(() => quickMatch());
    await b.locator('#rrd').click({ timeout: 20000 }); await a.locator('#rst:not([disabled])').click({ timeout: 20000 });
    await a.waitForTimeout(5000); for (const p of [a, b]) console.error('dbg', await p.evaluate(() => JSON.stringify({ rs: ON && ON.rs, v: ON && ON.version, started: ON && ON.started, g: !!(typeof G !== 'undefined' && G), w: typeof G !== 'undefined' && G && G.winner, md: document.getElementById('md').innerText.slice(0, 60) })));
    for (const p of [a, b]) await p.waitForFunction(() => typeof G !== 'undefined' && G && G.winner === null, null, { timeout: 30000 });
    await a.waitForTimeout(1500);
    const me = (await a.evaluate(() => G.active === 0)) ? a : b;
    const posts = [], gets = [];
    await me.route('**/api/play/rooms/**', async r => { (r.request().method() === 'POST' ? posts : gets).push(r.request().url()); await new Promise(ok => setTimeout(ok, LAG)); await r.continue().catch(() => {}); });
    await me.waitForTimeout(2500);
    const out = await me.evaluate(async () => {
      const toasts = [], mo = new MutationObserver(m => m.forEach(x => x.addedNodes.forEach(n => n.className === 't' && toasts.push(n.textContent)))); mo.observe(document.body, { childList: true });
      const key = () => G.turn + ' ' + G.active + ' ' + G.phase, from = key(), t0 = performance.now(); go0({ t: 'next' });
      await new Promise(ok => setTimeout(ok, 100)); go0({ t: 'next' });                     // an impatient second tap
      await new Promise(ok => setTimeout(ok, 300)); const sign = !!document.querySelector('#busy');
      while (key() === from && performance.now() - t0 < 8000) await new Promise(ok => setTimeout(ok, 25));
      const ms = Math.round(performance.now() - t0); await new Promise(ok => setTimeout(ok, 1500));
      return { msUntilShown: ms, signWhileWaiting: sign, signGone: !document.querySelector('#busy'), phase: from + ' > ' + key(), toasts };
    });
    console.log(JSON.stringify({ ...out, actionsSent: posts.length, errors }));
    await browser.close();
    if (errors.length || out.msUntilShown > LAG * 1.7 || !out.signWhileWaiting || !out.signGone || posts.length !== 1) process.exitCode = 1;
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
