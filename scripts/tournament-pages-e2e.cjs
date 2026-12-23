// Local only: the ranking page (tournament entrance) and every tab of the tournament hub on phone portrait and landscape. Usage: PORT=8818 node scripts/tournament-pages-e2e.cjs <dir>
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8818, BASE = `http://127.0.0.1:${PORT}`, OUT = process.argv[2] || '/tmp';
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], bad = [];
    for (const [vp, size] of [['port', { width: 390, height: 844 }], ['land', { width: 844, height: 390 }], ['desk', { width: 1440, height: 900 }]]) {
      const ctx = await browser.newContext({ viewport: size, hasTouch: vp !== 'desk' }), page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_guide', '1'); } catch {} });
      await page.goto(`${BASE}/play?tournament=1`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      // any picture far taller than its box means a style went missing
      const check = async name => {
        await page.waitForTimeout(900);
        const big = await page.evaluate(() => [...document.querySelectorAll('.tn-enter img, #tnv .tn-hero img, #tnv .tn-room img, #tnv .tn-ch img')].filter(i => i.getBoundingClientRect().height > 140).length);
        if (big) bad.push(name + ': ' + big);
        await page.screenshot({ path: `${OUT}/${name}.png` });
      };
      await page.evaluate(() => ranking()); await page.waitForSelector('.tn-enter'); await check(`rank-${vp}`);
      await page.evaluate(() => API('/tournaments/friendly', { method: 'POST', body: JSON.stringify({ name: 'ห้องทดสอบ', size: 8 }) }));
      for (const tab of ['home', 'friendly', 'events', 'hall', 'rules']) { await page.evaluate(t => tourneyList(null, t), tab); await page.waitForSelector('#tnv .tn-main > :not(.tn-note:only-child)'); await check(`hub-${tab}-${vp}`); }
      await page.evaluate(() => tourneyCreate()); await check(`create-${vp}`);
      // one open room per host: close the test room first
      await page.evaluate(async () => { for (const t of (await API('/tournaments')).tournaments) if (t.isHost) await API('/tournaments/' + t.id + '/host-cancel', { method: 'POST', body: '{}' }).catch(() => {}); });
      // card limits: the quick preset, a ban found by card name, and the room that shows them
      await page.getByRole('button', { name: '⚖ เท่าเทียม' }).click();
      const card = await page.evaluate(() => { const c = DEFS.find(c => c.type === 'character' && c.level === 15); return { id: c.id, name: dn(c) }; });
      await page.getByRole('button', { name: /เลือกการ์ดที่จะแบน/ }).click();
      await page.locator('#tnv .ta-card').first().waitFor(); await check(`banpage-${vp}`);
      await page.getByRole('button', { name: 'ตัวละคร', exact: true }).click();
      await page.getByPlaceholder('ค้นหาชื่อการ์ด').fill(card.name);
      await page.locator(`#tnv .ta-card[data-id="${card.id}"]`).click(); await check(`banpicked-${vp}`);
      await page.getByRole('button', { name: '✔ เสร็จแล้ว' }).click();
      await page.locator('#tnv .ta-presets').scrollIntoViewIfNeeded(); await check(`limits-${vp}`);
      await page.locator('#tnv .tn-form input').first().fill('ห้องมีกติกา');
      await page.getByRole('button', { name: '🚪 สร้างห้อง' }).click(); await page.waitForSelector('#tnv .ta-info'); await check(`room-${vp}`);
      const rules = await page.evaluate(async () => (await API('/tournaments/' + TNID)).tournament.settings.cardRules);
      if (rules.maxLevel !== 15 || rules.maxEvoCards !== 0 || rules.banned.length !== 1) bad.push('rules ' + JSON.stringify(rules));
      await page.evaluate(() => API('/tournaments/' + TNID + '/host-cancel', { method: 'POST', body: '{}' }));
      await ctx.close();
    }
    console.log(JSON.stringify({ tooBig: bad, errors }));
    await browser.close();
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
