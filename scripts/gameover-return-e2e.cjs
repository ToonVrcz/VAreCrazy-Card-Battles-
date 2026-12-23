// Local only: an online game ends, the player leaves the app without pressing the exit button and comes back: the result screen must be gone.
// Usage: PORT=8819 node scripts/gameover-return-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8819, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [];
    const open = async () => {
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch {} });
      await page.goto(`${BASE}/play`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      return page;
    };
    const away = (p, hidden) => p.evaluate(h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
    const onResult = p => p.evaluate(() => !!document.getElementById('again') && document.getElementById('md').classList.contains('on')).catch(() => false);
    // a quick match seats both in a room lobby: the guest presses ready, then the host starts
    const post = (p, path, body) => p.evaluate(([path, body]) => OA('/' + ON.code + path, { method: 'POST', body: JSON.stringify(body) }), [path, body]);
    const start = async (host, guest) => {
      await guest.waitForSelector('#rrd', { timeout: 20000 });
      await guest.locator('#rrd').click();
      await host.locator('#rst:not([disabled])').click({ timeout: 20000 });
    };
    const out = {};
    const a = await open(), b = await open(), s = await open();
    console.error('pages ready');
    await a.evaluate(() => quickMatch());
    await a.waitForFunction(() => ON && ON.code, null, { timeout: 15000 });
    await b.evaluate(() => quickMatch());
    await start(a, b);
    for (const p of [a, b]) await p.waitForFunction(() => typeof G !== 'undefined' && G && G.winner === null, null, { timeout: 30000 });
    console.error('game started');
    const code = await a.evaluate(() => ON.code);
    await s.evaluate(c => spectateRoom(c), code);
    await s.waitForFunction(() => ON && ON.spec && G, null, { timeout: 15000 });
    console.error('spectating');
    // leaving the app in the middle of a game changes nothing
    await away(a, true); await away(a, false);
    out.midGameStays = await a.evaluate(() => !!G && G.winner === null);
    await b.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }));
    for (const p of [a, s]) await p.waitForSelector('#again', { timeout: 20000 });
    for (const [name, p] of [['winner', a], ['spectator', s]]) {
      await away(p, true); await away(p, false);
      await p.waitForTimeout(1500);
      await p.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      out[name + 'BackHome'] = !(await onResult(p)) && await p.evaluate(() => !ON && !document.body.classList.contains('ingame'));
    }
    // a result that arrives while the app is in the background must still be shown once
    const c = await open(), d = await open();
    await c.evaluate(() => quickMatch()); await c.waitForFunction(() => ON && ON.code, null, { timeout: 15000 });
    await d.evaluate(() => quickMatch());
    await start(c, d);
    for (const p of [c, d]) await p.waitForFunction(() => typeof G !== 'undefined' && G && G.winner === null, null, { timeout: 30000 });
    await away(c, true);
    await d.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }));
    await c.waitForSelector('#again', { timeout: 20000 });
    await away(c, false); await c.waitForTimeout(1500);
    out.unseenResultShown = await onResult(c);
    console.log(JSON.stringify({ ...out, errors }));
    await browser.close();
    if (errors.length || Object.values(out).some(v => !v)) process.exitCode = 1;
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
