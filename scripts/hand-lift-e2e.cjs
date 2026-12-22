// Local-only: tapped hand card lifts and gets a thin gold side glow (landscape selection + portrait detail). In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8852, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [name, vp, portrait] of [['landscape', { width: 844, height: 390 }, false], ['portrait', { width: 390, height: 844 }, true]]) {
      const ctx = await br.newContext({ viewport: vp }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(p0 => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); if (p0) localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_anim', 'full') } catch (e) {} }, portrait);
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => closeM()); await p.evaluate(() => start()); await p.waitForTimeout(8000);
      await p.evaluate(() => { const c = document.querySelector('.hand .c[data-i="0"] img') || document.querySelector('.hand .c[data-i="0"]'); (document.querySelector('.hand .c[data-i="0"]')).dispatchEvent(new MouseEvent('click', { bubbles: true })) });
      await p.waitForTimeout(500);
      const o = await p.evaluate(() => { const e = document.querySelector('.hand .c.hsel'); const q = document.querySelector('.hand .c[data-i="1"]'); return { n: document.querySelectorAll('.hand .c.hsel').length, i: e && e.dataset.i, tf: e && getComputedStyle(e).transform, other: q && getComputedStyle(q).transform, bs: e && getComputedStyle(e).boxShadow } });
      ok(name + ': one hand card marked', o.n === 1 && o.i === '0', JSON.stringify(o));
      ok(name + ': it is lifted, neighbour is not', o.tf && o.tf !== 'none' && (o.other === 'none' || o.other === 'matrix(1, 0, 0, 1, 0, 0)'));
      await p.screenshot({ path: `/tmp/hand-${name}.png` });
      await p.evaluate(() => { closeM(); SELD = null; render() }); await p.waitForTimeout(300);
      ok(name + ': mark cleared', await p.evaluate(() => document.querySelectorAll('.hand .c.hsel').length === 0));
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
