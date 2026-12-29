// Local-only: board-art prefetch at match start, tap skips a cinematic job (and its overlay), governor steps down. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8851, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [], boards = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    p.on('request', r => { if (/\/assets\/board\//.test(r.url())) boards.push(r.url()) });
    await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_anim', 'full') } catch (e) {} });
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => closeM());
    await p.evaluate(() => start()); await p.waitForTimeout(3500);
    ok('board art prefetched (1-2 files)', boards.length >= 1 && boards.length <= 2 && boards.every(u => /-land\.jpg$/.test(u)), boards.join(','));
    const out = await p.evaluate(async () => {
      await new Promise(r => { const t = setInterval(() => { if (window.VGFX && !ANQ.busy()) { clearInterval(t); r() } /* the opening draw must finish first */ }, 100) });
      const o = {}; let settled = 0, ran = 0; fxLevel(70, 'X', '#fff');
      ANQ.add({ kind: 'c', tier: 'cinematic', ms: 1500, run: () => { ran++ }, settle: () => { settled++; fxLvClear() } });
      o.before = document.querySelectorAll('.fxlv').length; document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      o.settled = settled; o.ran = ran; o.after = document.querySelectorAll('.fxlv').length;
      XPV.reset('high'); o.t1 = XPV.feed(20); o.t2 = XPV.feed(20); o.t3 = XPV.feed(20); o.tier = XPV.tier(); return o });
    ok('cinematic job ran then a tap ended it', out.ran === 1 && out.settled === 1, JSON.stringify(out));
    ok('Lv overlay removed on skip', out.before === 1 && out.after === 0);
    ok('3 slow samples step the tier down once', out.t1 === null && out.t2 === null && out.t3 !== null);
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
