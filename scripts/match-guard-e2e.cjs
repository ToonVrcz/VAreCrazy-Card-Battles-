// Local only: while an online match is running, no menu page may cover it, whatever calls it (late network answer, stray handler);
// the match's own popups must stay. Usage: PORT=8823 node scripts/match-guard-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8823, BASE = `http://127.0.0.1:${PORT}`;
const PAGES = ['lobby()', 'ranking()', 'shop()', 'deckList()', 'collection()', 'more()', 'missions()', 'matchHistory()', 'profile()', 'purchases()', 'eventsPage()', 'roomList()', 'createRoom()', 'sharedDecks()', 'tutMenu()', 'learnMenu()', 'chalMenu()', 'guide(0)', 'drawView()', 'splash(()=>lobby())'];
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], covered = [];
    const open = async vp => {
      const page = await (await browser.newContext({ viewport: vp, hasTouch: true })).newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_portrait', '1'); } catch {} });
      await page.goto(`${BASE}/play`); await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      return page;
    };
    for (const [name, vp] of [['landscape', { width: 844, height: 390 }], ['portrait', { width: 390, height: 844 }]]) {
      const a = await open(vp), b = await open(vp);
      await a.evaluate(() => quickMatch()); await a.waitForFunction(() => ON && ON.code, null, { timeout: 15000 });
      await b.evaluate(() => quickMatch());
      await b.locator('#rrd').click({ timeout: 20000 }); await a.locator('#rst:not([disabled])').click({ timeout: 20000 });
      for (const p of [a, b]) await p.waitForFunction(() => typeof G !== 'undefined' && G && G.winner === null && document.body.classList.contains('ingame'), null, { timeout: 30000 });
      await a.waitForTimeout(800);
      for (const call of PAGES) {
        await a.evaluate(c => { (0, eval)(c); }, call); await a.waitForTimeout(700);
        const bad = await a.evaluate(() => { const m = document.getElementById('md'); return !document.body.classList.contains('ingame') || /\b(lbc|lbv|pvl|pvf|pg|splash|gdv|hub)\b/.test(m.className) || (m.classList.contains('on') && !!m.textContent.trim() && !m.querySelector('.resp,.govr')); });
        if (bad) { covered.push(name + ' ' + call); await a.evaluate(() => { closeM(); render(); }); }
      }
      // the match's own popups stay
      for (const call of ['detail({card:G.players[ON.seatV||0].hand[0]||DEFS[0]})', 'graveView(0)', 'deckView()']) {
        const open = await a.evaluate(async c => { try { (0, eval)(c); } catch (e) { return 'skip ' + e.message; } await new Promise(r => setTimeout(r, 500)); const ok = document.getElementById('md').classList.contains('on'); closeM(); render(); return ok; }, call);
        if (open !== true) covered.push(name + ' popup ' + call + ' -> ' + open);
      }
    }
    console.log(JSON.stringify({ covered, errors }));
    await browser.close();
    if (errors.length || covered.length) process.exitCode = 1;
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
