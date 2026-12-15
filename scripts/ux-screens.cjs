const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const { spawn } = require('node:child_process');
const PORT = 8811, BASE = `http://127.0.0.1:${PORT}`, D = '/home/claude/varecrazy-card-battles-/docs/ux/screens/';
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch();
  try {
    const c = await br.newContext({ ...devices['Pixel 5'] }); const p = await c.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await p.goto(BASE + '/play?splash=1'); await p.waitForTimeout(2500); await p.screenshot({ path: D + '01-splash.png' });
    await p.evaluate(() => document.getElementById('md').click()); await p.waitForTimeout(4000); await p.screenshot({ path: D + '02-first-guide.png' });
    await p.evaluate(() => { const b = document.getElementById('gsk'); if (b) b.click(); }); await p.waitForTimeout(2500); await p.screenshot({ path: D + '03-lobby.png' });
    await p.evaluate(() => { try { TUT.begin(); } catch (e) {} }); await p.waitForTimeout(2500); await p.screenshot({ path: D + '04-tutorial-start.png' });
    await p.evaluate(() => { try { TUT.skip && TUT.skip(); } catch (e) {} });
    await p.reload(); await p.waitForTimeout(2000); await p.evaluate(() => { try { closeM(); } catch (e) {} });
    await p.evaluate(() => { try { start(); } catch (e) {} }); await p.waitForTimeout(3000); await p.screenshot({ path: D + '05-battle-start.png' });
    console.log('errs', errs.join('|'));
  } finally { srv.kill(); await br.close(); }
})();
