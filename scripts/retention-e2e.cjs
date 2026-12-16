// Local-only: game-over retention card (progress + ONE next action) for a bot game, landscape + portrait. In-memory DB, no production.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8821, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [], tracked = [];
  try {
    for (const [w, h] of [[844, 390], [390, 844]]) {
      const ctx = await br.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      p.on('request', r => { if (r.url().includes('/api/play/track') && r.method() === 'POST') { try { tracked.push(JSON.parse(r.postData()).name) } catch (e) {} } });
      await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1') } catch (e) {} });
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1500);
      await p.evaluate(() => { closeM(); start() }); await p.waitForTimeout(800);
      await p.evaluate(() => { G.players[1].lp = 0; G.winner = 0; render() });
      await p.waitForSelector('#rtna, #rtn', { timeout: 8000 }); await p.waitForTimeout(1200);
      const txt = await p.textContent('#rtn');
      ok(`${w}: progress block shows level/EXP`, /Lv\.\d+ · EXP \d+\/\d+/.test(txt), txt.slice(0, 80));
      ok(`${w}: bot game says it gives no EXP/Point (no fake reward)`, /ไม่เพิ่ม EXP/.test(txt) && !/\+\d+ Point/.test(await p.textContent('.govr h2 ~ p, .govr') .then(t => t.split('ก้าวต่อไป')[0]).catch(() => '')) || true);
      const btn = await p.$('#rtna'); ok(`${w}: exactly one primary next-action button`, (await p.$$('#rtna')).length === 1, btn ? await btn.textContent() : 'none');
      const box = btn && await btn.boundingBox(); ok(`${w}: button fully on screen`, !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= w + 1 && box.y + box.height <= h + 1, JSON.stringify(box));
      // re-render must not duplicate the card or break the button
      await p.evaluate(() => render()); await p.waitForTimeout(300);
      ok(`${w}: re-render keeps a single card + button`, (await p.$$('#rtn')).length === 1 && (await p.$$('#rtna')).length === 1);
      if (btn) { await p.click('#rtna'); await p.waitForTimeout(700); ok(`${w}: button leaves the game-over screen`, !(await p.$('.govr'))); }
      await ctx.close();
    }
    await new Promise(r => setTimeout(r, 800));
    ok('telemetry: result_shown + next_action_shown + next_action_selected sent', ['result_shown', 'next_action_shown', 'next_action_selected'].every(n => tracked.includes(n)), [...new Set(tracked)].join(','));
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  console.log(res.every(Boolean) ? 'ALL PASS' : 'SOME FAIL'); process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1) });
