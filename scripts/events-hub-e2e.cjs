// Local only: the lobby news panel opens the events hub; its banners lead to their pages. Usage: PORT=8831 node scripts/events-hub-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8831, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  let fail = 0; const ok = (n, v) => { if (!v) fail = 1; console.log((v ? 'PASS ' : 'FAIL ') + n); };
  try {
    await new Promise((res, rej) => { srv.stdout.on('data', d => String(d).includes('READY') && res()); srv.on('exit', () => rej(new Error('server exited'))); setTimeout(() => rej(new Error('server timeout')), 90000); });
    const browser = await chromium.launch();
    for (const [w, h] of [[844, 390], [390, 844], [1280, 720]]) {
      const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch {} });
      // one admin banner, served as the API would
      await page.route('**/api/play/events', async r => { const res = await r.fetch(), j = await res.json(); j.items = [{ title: 'การ์ดใหม่มาแล้ว', body: 'ทดสอบประกาศ <b>ไม่ใช่ HTML</b>', kind: 'card', image: '/assets/shop/pack-follow-you.webp', link: 'draw', endsAt: null }]; await r.fulfill({ response: res, json: j }); });
      await page.goto(`${BASE}/play`); await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      await page.evaluate(() => lobby()); await page.waitForTimeout(800);
      if (w > h) { await page.locator('.c-nw .evc').click({ position: { x: 100, y: 60 } }); ok(`${w}: tapping the news picture opens the hub`, await page.locator('.evh').waitFor({ timeout: 8000 }).then(() => true, () => false));
        await page.evaluate(() => lobby()); await page.waitForTimeout(500); await page.locator('.c-evall').click(); }
      else await page.locator('.lbnews [data-go="ev"], .pvnews [data-go="ev"], [data-go="ev"]').first().click();
      await page.waitForSelector('.evh .evf', { timeout: 10000 }); await page.waitForTimeout(900);
      ok(`${w}: banner and farm cards show`, await page.evaluate(() => !!document.querySelector('.evn.pic img') && document.querySelectorAll('.evf').length >= 4 && /280/.test(document.querySelector('.evfs').textContent)));
      ok(`${w}: admin text is shown as text`, await page.evaluate(() => !document.querySelector('.evn small b')));
      ok(`${w}: no sideways scrolling`, await page.evaluate(() => document.querySelector('#md .box').scrollWidth <= document.querySelector('#md .box').clientWidth + 1));
      await page.screenshot({ path: `/tmp/audit/events-${w}.png` });
      await page.evaluate(() => document.querySelector('.evfs').scrollIntoView()); await page.waitForTimeout(300); await page.screenshot({ path: `/tmp/audit/events-${w}-b.png` });
      await page.locator('.evf', { hasText: 'ภารกิจประจำวัน' }).click(); await page.waitForTimeout(1200);
      ok(`${w}: the missions banner opens missions`, await page.evaluate(() => !document.querySelector('.evh') && /ภารกิจ/.test(document.getElementById('md').textContent)));
      ok(`${w}: no page errors`, errors.length === 0); if (errors.length) console.log(errors[0]);
      await page.close();
    }
    await browser.close();
  } catch (e) { console.log('FAIL ' + e.message.split('\n').slice(0, 3).join(' | ')); fail = 1; }
  stop(); process.exit(fail);
})();
