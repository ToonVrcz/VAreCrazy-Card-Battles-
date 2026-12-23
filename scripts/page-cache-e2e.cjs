// Local-only: shop/ranking/history/profile show a loading screen only on the first visit. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8861, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [name, vp, portrait] of [['pc', { width: 1600, height: 900 }, false], ['phone', { width: 844, height: 390 }, false], ['portrait', { width: 390, height: 844 }, true]]) {
      const ctx = await br.newContext({ viewport: vp }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(p0 => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); if (p0) localStorage.setItem('vcz_portrait', '1') } catch (e) {} }, portrait);
      await p.route('**/api/play/**', async r => { await new Promise(f => setTimeout(f, 700)); await r.continue() });
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof shop === 'function' && DEFS.length > 0 && ME.ok, null, { timeout: 30000 }); await p.waitForTimeout(1200);
      const loading = () => p.evaluate(() => /กำลังโหลด/.test(document.querySelector('#md').textContent));
      for (const [pg, call] of [['shop', 'shop()'], ['rank', 'ranking()'], ['hist', 'matchHistory()'], ['profile', 'profile()']]) {
        await p.evaluate(c => { window.eval(c) }, call); const first = await loading(); await p.waitForTimeout(3000);
        await p.evaluate(() => lobby()); await p.waitForTimeout(300);
        await p.evaluate(c => { window.eval(c) }, call); await p.waitForTimeout(60); const again = await loading();
        const len = await p.evaluate(() => document.querySelector('#md').textContent.length);
        ok(`${name} ${pg}: loading only the first time`, first && !again && len > 40, `first=${first} again=${again} len=${len}`);
        await p.waitForTimeout(2500); ok(`${name} ${pg}: still shown after quiet refresh`, !(await loading()));
        await p.screenshot({ path: `/tmp/pc-${name}-${pg}.png` });
      }
      // leaving before the quiet refresh lands must not pull the page back
      await p.evaluate(() => { ranking() }); await p.evaluate(() => { lobby() }); await p.waitForTimeout(3000);
      ok(name + ': late refresh does not replace the lobby', await p.evaluate(() => !/จัดอันดับจากจำนวนชนะ/.test(document.querySelector('#md').textContent)));
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
