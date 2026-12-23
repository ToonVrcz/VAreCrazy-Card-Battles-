// Local-only: confirm boxes are drawn inside the game (no browser dialog) and cover the screen. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8883, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('node', ['--import', 'tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 100000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [name, vp, portrait] of [['pc', { width: 1600, height: 900 }, false], ['phone', { width: 844, height: 390 }, false], ['portrait', { width: 390, height: 844 }, true]]) {
      const ctx = await br.newContext({ viewport: vp }), p = await ctx.newPage(); let native = 0;
      p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => { native++; d.dismiss(); });
      await p.addInitScript(p0 => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); if (p0) localStorage.setItem('vcz_portrait', '1') } catch (e) {} }, portrait);
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && ME.ok, null, { timeout: 30000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => { closeM(); start() }); await p.waitForTimeout(7000);
      const leave = () => p.evaluate(() => { const b = document.createElement('button'); b.id = 'lv'; document.body.appendChild(b); b.click(); b.remove() });
      await leave(); await p.waitForTimeout(300);
      const box = await p.evaluate(() => { const a = document.querySelector('#ask'); if (!a) return null; const r = a.getBoundingClientRect(), d = a.firstElementChild.getBoundingClientRect(); return { full: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, inside: d.left >= 0 && d.right <= innerWidth && d.top >= 0 && d.bottom <= innerHeight, mid: Math.abs((d.top + d.bottom) / 2 - innerHeight / 2) < 4 } });
      ok(name + ': in-game box, full screen, centred', box && box.full && box.inside && box.mid, JSON.stringify(box));
      await p.screenshot({ path: `/tmp/ask-${name}.png` });
      await p.click('#ask .askn'); await p.waitForTimeout(400);
      ok(name + ': cancel keeps the game', await p.evaluate(() => !document.querySelector('#ask') && !!G));
      await leave(); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      ok(name + ': Esc closes', await p.evaluate(() => !document.querySelector('#ask')));
      await leave(); await p.waitForTimeout(200);
      await Promise.all([p.waitForNavigation({ timeout: 15000 }), p.click('#ask .asky')]);
      ok(name + ': OK leaves to the lobby', true);
      ok(name + ': no browser dialog', native === 0, String(native));
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
