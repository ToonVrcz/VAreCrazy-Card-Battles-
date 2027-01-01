// Local-only: after a reload puts the player back in a bot game, both partners and the ultimate button are on screen at once, with no tap needed.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8862, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1') } catch (e) {} });
    const ready = async () => { await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(1500); };
    const hud = () => p.evaluate(() => [!!document.querySelector('#ptn'), !!document.querySelector('#ptnf')].join());
    await p.goto(BASE + '/play'); await ready();
    // the way a new player gets there: draw, choose the partner, play
    await p.locator('#wdr').click({ timeout: 20000 }); await p.locator('#arpk .artl').nth(1).click(); await p.locator('#arin').click(); await p.locator('#wpl').click(); await p.waitForTimeout(3000);
    ok('a new bot game shows both partners', (await hud()) === 'true,true', await hud());
    await p.reload(); await ready();
    ok('the resumed game is back', await p.evaluate(() => document.body.classList.contains('ingame') && !!G));
    ok('the resumed game shows both partners before any tap', (await hud()) === 'true,true', await hud());
    ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
