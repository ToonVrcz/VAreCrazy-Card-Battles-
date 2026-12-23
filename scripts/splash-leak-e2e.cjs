// Local only: the start screen is replaced without being tapped (coming back into a tournament), then a popup is tapped in a match.
// The home screen must not appear over the game. Usage: PORT=8820 node scripts/splash-leak-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8820, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], out = {};
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch {} });
    await page.goto(`${BASE}/play?tournament=1&splash=1`);
    await page.waitForSelector('#spg', { timeout: 30000 });
    await page.evaluate(() => refreshMe());
    await page.waitForFunction(() => ME.ok, null, { timeout: 30000 });
    // a tournament with three bots, started and entered while the start screen is still underneath
    const id = await page.evaluate(async () => {
      const post = (p, b) => API(p, { method: 'POST', body: JSON.stringify(b) });
      const { id } = await post('/tournaments/friendly', { name: 'ศึกทดสอบ', size: 4, maxLevel: 40, prepSeconds: 300 });
      await post(`/tournaments/${id}/bot-add`, { level: 'easy', fill: true });
      await post(`/tournaments/${id}/checkin`, { deck: deckIdsOrStarter(), evo: myEvoIds() || [] });
      await post(`/tournaments/${id}/host-start`, {});
      return id;
    });
    await page.evaluate(id => tourneyView(id), id);
    await page.locator('#tnv #tnprep').waitFor({ state: 'attached', timeout: 10000 });
    await page.evaluate(id => API(`/tournaments/${id}/ready`, { method: 'POST', body: '{}' }), id);
    await page.waitForFunction(() => typeof G !== 'undefined' && typeof ON !== 'undefined' && ON && G && G.winner === null, null, { timeout: 20000 });
    await page.waitForTimeout(800);
    // any popup of the match: card detail of a card in hand, then close it
    for (const tap of ['popup', 'popup again']) {
      await page.evaluate(() => { $('#md').className = 'on'; $('#md').innerHTML = '<div class="box"><button id="probe">✕</button></div>'; });
      await page.locator('#probe').click();
      await page.evaluate(() => closeM());
      await page.waitForTimeout(300);
      out['stays in the match after ' + tap] = await page.evaluate(() => !document.querySelector('#lb, .c-play') && document.body.classList.contains('ingame'));
    }
    // and the start screen itself still works when it really is on screen
    await page.goto(`${BASE}/play?splash=1`);
    await page.evaluate(() => localStorage.removeItem('vcz_room')); await page.goto(`${BASE}/play?splash=1`);
    await page.locator('#spg').click({ force: true }); await page.waitForSelector('#lb, .c-play', { timeout: 8000 });
    out['start button opens home'] = true;
    console.log(JSON.stringify({ ...out, errors }));
    await browser.close();
    if (errors.length || Object.values(out).some(v => !v)) process.exitCode = 1;
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
