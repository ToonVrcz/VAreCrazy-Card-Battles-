// Local only: the lobby's Deck card opens the deck page. Usage: PORT=8825 node scripts/lobby-deck-tap-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8825, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  let fail = 0; const ok = (n, v) => { if (!v) fail = 1; console.log((v ? 'PASS ' : 'FAIL ') + n); };
  try {
    await new Promise((res, rej) => { srv.stdout.on('data', d => String(d).includes('READY') && res()); srv.on('exit', () => rej(new Error('server exited'))); setTimeout(() => rej(new Error('server timeout')), 90000); });
    const browser = await chromium.launch();
    for (const vp of [{ width: 844, height: 390 }, { width: 1280, height: 720 }]) {
      const page = await (await browser.newContext({ viewport: vp, hasTouch: true })).newPage(); const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch {} });
      await page.goto(`${BASE}/play`); await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      // twice: with no chosen deck, then with a saved active deck (its name is on the card)
      for (const state of ['no deck', 'saved deck']) {
        await page.evaluate(s => { if (s === 'saved deck') { const id = 'x1'; DS.list = [{ id, name: 'ทดสอบ', cards: starterDeck().map(c => c.id), evo: null }]; DS.active = id; saveStore(); } lobby(); }, state);
        await page.waitForTimeout(700);
        if (state === 'saved deck') ok(`${vp.width}: the deck card names the deck in use`, /ทดสอบ/.test(await page.locator('[data-hub=deck]').innerText()));
        await page.locator('[data-hub=deck]').click({ timeout: 10000 });
        await page.waitForTimeout(600);
        ok(`${vp.width}: tap on the deck card (${state}) opens the deck page`, await page.evaluate(() => /เด็คของฉัน/.test(document.getElementById('md').textContent)));
      }
      await page.evaluate(() => lobby()); await page.waitForTimeout(500);
      await page.locator('[data-hub=deck]').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600);
      ok(`${vp.width}: keyboard Enter opens it too`, await page.evaluate(() => /เด็คของฉัน/.test(document.getElementById('md').textContent)));
      ok(`${vp.width}: no page errors`, errors.length === 0);
      await page.close();
    }
    await browser.close();
  } catch (e) { console.log('FAIL ' + e.message.split('\n')[0]); fail = 1; }
  stop(); process.exit(fail);
})();
