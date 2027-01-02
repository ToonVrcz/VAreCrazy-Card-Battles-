// Local only: the phone's Back button acts as the in-game back and never drops out of a screen or a match.
// Usage: PORT=8827 node scripts/phone-back-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8827, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = []; let fail = 0;
    const check = (name, ok, info) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ' ' + JSON.stringify(info)}`); if (!ok) fail++; };
    for (const [v, vp] of [['landscape', { width: 844, height: 390 }], ['portrait', { width: 390, height: 844 }]].filter(x => !process.env.ONLY || x[0] === process.env.ONLY)) {
      const page = await (await browser.newContext({ viewport: vp, hasTouch: true })).newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.context().addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_portrait', '1'); } catch {} });
      await page.goto(`${BASE}/`); await page.goto(`${BASE}/play`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const wait = ms => page.waitForTimeout(ms || 500);
      const run = async c => { await page.evaluate(c => { (0, eval)(c); }, c); await wait(); };
      const tap = async () => { await page.keyboard.press('Shift'); await wait(150); };   // any input arms the spare history entry
      const back = async () => { await page.evaluate(() => history.back()); await wait(); };
      const state = () => page.evaluate(() => ({ path: location.pathname, lobby: /\bpvl\b/.test(document.getElementById('md')?.className || '') || (/\b(lbc|lbv)\b/.test(document.getElementById('md')?.className || '') && !/\bpg\b/.test(document.getElementById('md').className)), md: document.getElementById('md')?.className, ingame: document.body.classList.contains('ingame'), text: (document.getElementById('md')?.innerText || '').slice(0, 80) }));
      const toLobby = async () => { await run('closeM(); lobby()'); await tap(); };
      const here = async () => (await state()).path === '/play';

      await page.locator('body').evaluate(() => { document.querySelector('#md .splash, #md.splash')?.click(); });
      await toLobby();
      for (const [label, call] of [['shop', 'shop()'], ['collection', 'collection()'], ['deck list', 'deckList()'], ['ranking', 'ranking()'], ['profile', 'profile()'], ['history', 'matchHistory()'], ['more', 'more()'], ['missions', 'missions()'], ['events', 'eventsPage()'], ['rooms', 'roomList()'], ['draw', 'drawView()'], ['story', 'storyHome()']]) {
        await toLobby(); await run(call); await wait(600); await tap();
        const before = !(await state()).lobby || await page.evaluate(() => !!document.querySelector('#stv,#tnv'));
        check(`${v} ${label} opened`, before, await state());
        await back();
        for (let i = 0; i < 3 && !(await state()).lobby; i++) await back();
        const s = await state(), extra = await page.evaluate(() => !!document.querySelector('#stv,#tnv'));
        check(`${v} back from ${label} reaches lobby`, s.path === '/play' && s.lobby && !extra, { ...s, extra });
      }
      // play sheet
      await toLobby(); await run("pvSheet(document.getElementById('md'))"); await tap(); await back();
      check(`${v} back closes the play sheet`, await here() && await page.evaluate(() => !document.querySelector('.psh')), await state());
      // card detail returns to collection
      await toLobby(); await run('collection()'); await run("detail(DEFS[0],'col',0)"); await tap(); await back();
      let s = await state(); check(`${v} back closes card detail`, await here() && await page.evaluate(() => !document.querySelector('#md .dtl')) && !s.lobby, s);
      // in-game dialog
      await toLobby(); await page.evaluate(() => { window.__a = 'open'; uiAsk('ทดสอบ').then(x => { window.__a = x; }); }); await wait(); await tap(); await back();
      check(`${v} back cancels a dialog`, await here() && await page.evaluate(() => window.__a === false && !document.getElementById('ask')), await state());
      // in a bot match
      await toLobby(); await run('closeM(); start()'); await wait(2500); await tap();
      for (let i = 0; i < 4; i++) { await tap(); await back(); }
      s = await state(); const alive = await page.evaluate(() => !!G && G.winner === null);
      check(`${v} back never leaves a match`, s.path === '/play' && s.ingame && alive, { ...s, alive });
      await run('settingsM()'); await tap(); await back();
      check(`${v} back closes settings in a match`, await page.evaluate(() => !document.getElementById('md').classList.contains('on')) && (await state()).ingame, await state());
      // from the lobby: first press only warns, second leaves (a fresh tab, as a player arrives)
      const p2 = await page.context().newPage(); p2.on('pageerror', e => errors.push(e.message));
      await page.evaluate(() => localStorage.removeItem('vcz_botg'));
      await p2.goto(`${BASE}/`); await p2.goto(`${BASE}/play`); await p2.waitForFunction(() => typeof ME !== 'undefined' && ME.ok); await p2.waitForTimeout(800);
      await p2.evaluate(() => { closeM(); lobby(); }); await p2.keyboard.press('Shift');
      await p2.evaluate(() => history.back()); await p2.waitForTimeout(500); check(`${v} first back in lobby stays`, new URL(p2.url()).pathname === '/play', p2.url());
      await p2.evaluate(() => history.back()); await p2.waitForTimeout(800); check(`${v} second back in lobby leaves`, new URL(p2.url()).pathname === '/', p2.url());
      await page.context().close();
    }
    console.log(JSON.stringify({ fail, errors }));
    await browser.close();
    if (errors.length || fail) process.exitCode = 1;
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
