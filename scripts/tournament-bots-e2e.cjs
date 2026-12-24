// Local only: a friendly room filled with bots, then the first game against a bot. Usage: PORT=8815 node scripts/tournament-bracket-e2e.cjs <screenshot-dir>
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8815, BASE = `http://127.0.0.1:${PORT}`, OUT = process.argv[2] || '/tmp';
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], P = [];
    for (let i = 0; i < 2; i++) {
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`P${i + 1}: ${e.message}`));
      await page.goto(`${BASE}/play?tournament=1`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      P.push(page);
    }
    const api = (p, path, body) => p.evaluate(([path, body]) => API(path, body === null ? {} : { method: 'POST', body: JSON.stringify(body) }), [path, body]);
    const { id } = await api(P[0], '/tournaments/friendly', { name: 'ห้องมีบอท', size: 8, maxLevel: 40, prepSeconds: 300 });
    await P[0].evaluate(id => tourneyView(id), id);
    await P[0].waitForSelector('#tnv .tn-bots');
    await P[0].locator('#tnv .tn-bots select').selectOption('hard');
    await P[0].getByRole('button', { name: '+ เพิ่มบอท' }).click();
    await P[0].waitForSelector('#tnv .ta-x');
    await P[0].locator('#tnv .tn-bots select').selectOption('random');
    await P[0].getByRole('button', { name: '🤖 เติมที่ว่างด้วยบอท' }).click();
    await P[0].waitForFunction(() => document.querySelectorAll('#tnv .ta-x').length === 7);
    await P[0].locator('#tnv .ta-x').last().click();
    await P[0].waitForFunction(() => document.querySelectorAll('#tnv .ta-x').length === 6);
    await P[0].locator('#tnv .tn-bots').scrollIntoViewIfNeeded();
    await P[0].screenshot({ path: `${OUT}/bot-1-lobby.png` });
    await P[0].getByRole('button', { name: /พร้อม \(ใช้เด็คนี้\)/ }).click();
    await P[0].getByRole('button', { name: '▶ เริ่มแข่ง' }).click();
    await P[0].waitForTimeout(2500); await P[0].evaluate(id => tourneyView(id), id); // the first view after the start opens deck prep
    await P[0].waitForSelector('#tnv .tbk .tn-m:not(.tbd)');
    await P[0].locator('#tnv .tbk').evaluate(e => e.scrollIntoView());
    await P[0].screenshot({ path: `${OUT}/bot-2-started.png` });
    const m = (await api(P[0], `/tournaments/${id}`, null)).myMatch;
    await api(P[0], `/tournaments/${id}/ready`, {});
    const live = (await api(P[0], `/tournaments/${id}`, null)).myMatch;
    await P[0].evaluate(id => tourneyView(id), id);
    await P[0].getByRole('button', { name: '⚔ เข้าเล่นเลย' }).click();
    await P[0].waitForTimeout(4000);
    await P[0].screenshot({ path: `${OUT}/bot-3-battle.png` });
    console.log(JSON.stringify({ before: m && m.status, after: live && live.status, errors }));
    await browser.close();
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
