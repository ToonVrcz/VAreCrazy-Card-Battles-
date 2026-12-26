// Local-only: Main Menu -> PLAY BATTLE -> Central Lobby -> mode pages (owner 2026-12-26). Desktop, phone portrait, phone landscape.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8871, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS || ''; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const VIEWS = { desk: { width: 1920, height: 1080 }, port: { width: 390, height: 844 }, land: { width: 844, height: 390 } };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'], detached: true });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [v, viewport] of Object.entries(VIEWS)) {
      const ctx = await br.newContext({ viewport, hasTouch: v !== 'desk', isMobile: v !== 'desk' }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(v + ' ' + e));
      p.on('response', r => { if (r.status() === 404 && /\/assets\//.test(r.url())) errs.push('404 ' + r.url()); });
      await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_anim', 'off') } catch (e) {} });
      const vis = s => p.locator(s).first().isVisible();
      const wait = s => p.waitForSelector(s, { state: 'visible', timeout: 8000 }).then(() => true, () => false);
      const shot = async n => { if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: `${SHOTS}/${n}-${v}.png` }) } };
      // every visible control of the current screen is inside the viewport and nothing sits on top of it
      const fits = () => p.evaluate(() => [...document.querySelectorAll('#md button')].filter(b => b.offsetParent).filter(b => { const r = b.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) return true; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(t && b.contains(t)) }).map(b => b.id || b.textContent.trim().slice(0, 20)));
      const rot = () => p.evaluate(() => (document.body.classList.remove('vcz-pt'), getComputedStyle)(document.getElementById('rot')).display !== 'none'); // the test server opts out of the cover for old checks; undo it here

      await p.goto(BASE + '/play?splash=1&story=1&adv=1'); await wait('#spg'); await p.waitForTimeout(1200);
      ok(`${v}: opening the game shows the Main Menu with PLAY BATTLE only`, await vis('#spg') && !(await vis('[data-hub]')));
      ok(`${v}: Main Menu fits and is usable`, (await fits()).length === 0 && !(await rot()), JSON.stringify(await fits()));
      await shot('menu');
      await p.click('#spg'); await wait('[data-hub="pvp"]'); await p.waitForTimeout(600);
      ok(`${v}: PLAY BATTLE opens the Central Lobby, not a battle or the deck page`, await vis('[data-hub="pvp"]') && await p.evaluate(() => !G && !document.body.classList.contains('ingame') && !document.querySelector('.dbx')));
      for (const k of ['pvp', 'story', 'bot', 'deck', 'profile', 'col', 'shop', 'community']) ok(`${v}: lobby has ${k}`, await vis(`[data-hub="${k}"]`));
      ok(`${v}: lobby fits and is usable`, (await fits()).length === 0 && !(await rot()), JSON.stringify(await fits()));
      await shot('lobby');

      for (const [k, mark] of [['pvp', '#lq'], ['bot', '#lb'], ['community', '[data-cm="rank"]'], ['story', '[data-st="story"]']]) {
        await p.click(`[data-hub="${k}"]`); const there = await wait(mark);
        const bad = there ? await fits() : ['missing'];
        ok(`${v}: ${k} page opens and fits`, there && bad.length === 0 && !(await rot()), JSON.stringify(bad));
        await shot('mode-' + k);
        await p.click('#hbk').catch(() => {}); ok(`${v}: ${k} page goes back to the lobby`, await wait('[data-hub="pvp"]'));
      }
      for (const [k, mark] of [['deck', '#dnw, #dsv, .dkrow'], ['profile', '#ph, .pfp'], ['col', '#md.pg-col, #md[data-pv="col"], #cms'], ['shop', '#md.pg-shop, #md[data-pv="shop"], .pkb, #shph']]) {
        await p.click(`[data-hub="${k}"]`); const there = await wait(mark);
        ok(`${v}: ${k} opens the real screen`, there);
        await p.evaluate(() => goTo('lobby')); await wait('[data-hub="pvp"]');
      }
      await p.click('[data-hub="story"]'); await p.click('[data-st="story"]'); ok(`${v}: Story Mode shows the story selection`, await wait('.stm-hero, .stm-sub'), await p.evaluate(() => document.querySelector('#md').innerHTML.slice(0, 120)));
      await p.evaluate(() => { stClose(); closeM(); lobby() }); await wait('[data-hub="pvp"]');

      await p.click('#hmore'); ok(`${v}: the menu button opens the more menu, not missions`, await wait('.mmb'));
      await p.evaluate(() => goTo('lobby')); await wait('[data-hub="pvp"]');
      await p.click('#hmenu'); ok(`${v}: back button returns to the Main Menu`, await wait('#spg'));
      await p.click('#spg'); await wait('[data-hub="bot"]'); await p.click('[data-hub="bot"]'); await p.click('#lb');
      const playing = await p.waitForFunction(() => document.body.classList.contains('ingame') && !!G, null, { timeout: 15000 }).then(() => true, () => false);
      ok(`${v}: Bot Battle starts a real bot game`, playing);
      await p.waitForTimeout(600);
      ok(`${v}: rotate screen appears only in a portrait battle`, (await rot()) === (v === 'port'));
      await ctx.close();
    }
    ok('no page errors or missing assets', errs.length === 0, errs.slice(0, 5).join(' | '));
  } finally { await br.close(); try { process.kill(-srv.pid) } catch (e) {} }
  console.log(`${res.filter(Boolean).length}/${res.length}`); process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1) });
