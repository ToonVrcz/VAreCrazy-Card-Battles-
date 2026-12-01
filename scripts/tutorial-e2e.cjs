// Local-only: interactive tutorial (spotlight + lock + skip) in landscape and portrait.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8814, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [w, h] of [[844, 390], [390, 844]]) {
      const p = await (await br.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof TUT !== 'undefined' && DEFS.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => TUT.begin()); await p.waitForSelector('#tutp', { timeout: 8000 });
      ok(`${w}: tutorial popup shows`, /ยินดีต้อนรับ/.test(await p.textContent('#tutp')));
      ok(`${w}: skip button always present`, !!(await p.$('#tutp .r')));
      // lock: tapping a hand card must do nothing while a non-interactive step is shown
      const before = await p.evaluate(() => G.players[0].field.filter(Boolean).length);
      await p.evaluate(() => { document.querySelector('.hand .c')?.click() });
      await p.mouse.click(5, h / 2); await p.waitForTimeout(150);
      ok(`${w}: stray taps blocked`, /ยินดีต้อนรับ/.test(await p.textContent('#tutp')) && before === 0);
      let title = '', guard = 0, lowered = false;
      while (guard++ < 900) {
        title = (await p.textContent('#tutp b').catch(() => '')) || '';
        if (lowered) await p.evaluate(() => { if (G.active === 0 && G.winner === null) { G.players[1].field.fill(null) } });
        if (/ชนะแล้ว|จบเกม/.test(title)) break;
        if (guard % 20 === 0) console.log(guard, title, await p.evaluate(() => `t${G.turn} a${G.active} ${G.phase} lp${G.players[0].lp}/${G.players[1].lp} f${G.players[0].field.filter(Boolean).length}/${G.players[1].field.filter(Boolean).length} hl${document.querySelectorAll('.tut-hl').length}`));
        const nx = await p.$("#tutp .g"); if (nx) { await nx.click(); await p.waitForTimeout(150); continue; }
        if (/ตอบโต้/.test(title)) { const b = await p.$('#md .resp button'); if (b) await b.click(); await p.waitForTimeout(300); continue; }
        if (/ตาของศัตรู/.test(title)) { await p.waitForTimeout(300); continue; }
        if (!lowered && /โจมตี!|ไปเฟสต่อสู้|จบเทิร์น|อัญเชิญเพิ่ม|เทิร์นของคุณ/.test(title)) { lowered = true; await p.evaluate(() => { G.players[1].lp = 5; G.players[1].field.fill(null) }); }
        const box = await p.evaluate(() => { const e = document.querySelector('.tut-hl'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] });
        if (!box) { await p.waitForTimeout(300); continue; }
        await p.mouse.click(box[0], box[1]); await p.waitForTimeout(450);
      }
      ok(`${w}: walked every step to the end`, /ชนะแล้ว|จบเกม/.test(title) && await p.evaluate(() => G.winner !== null), title + ' guard=' + guard);
      ok(`${w}: player summoned and attacked`, await p.evaluate(() => G.players[0].field.some(Boolean)));
      await p.click('#tutp .g'); await p.waitForTimeout(300);
      ok(`${w}: overlay gone after "ดูผลเกม", game continues`, !(await p.$('#tut')) && await p.evaluate(() => !!G));
      // skip path
      await p.evaluate(() => { localStorage.removeItem('vcz_tut'); TUT.begin() }); await p.waitForSelector('#tutp .r');
      await p.click('#tutp .r'); await p.waitForTimeout(300);
      ok(`${w}: skip removes the lock`, !(await p.$('#tut')) && await p.evaluate(() => localStorage.getItem('vcz_tut') === '1'));
    }
    ok('no page errors', errs.length === 0, errs.join('|'));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
