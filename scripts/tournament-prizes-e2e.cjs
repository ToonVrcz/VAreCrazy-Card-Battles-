// Local only: the host of a friendly room puts up card prizes and another player sees them. Usage: PORT=8816 node scripts/tournament-prizes-e2e.cjs <screenshot-dir>
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8816, BASE = `http://127.0.0.1:${PORT}`, OUT = process.argv[2] || '/tmp';
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT, E2E_EPIC: '1' }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], P = [];
    for (const vp of [{ width: 844, height: 390 }, { width: 740, height: 360 }]) {
      const ctx = await browser.newContext({ viewport: vp, hasTouch: true }), page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${BASE}/play?tournament=1`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      P.push(page);
    }
    const api = (p, path, body) => p.evaluate(([path, body]) => API(path, body === null ? {} : { method: 'POST', body: JSON.stringify(body) }), [path, body]);
    const { id } = await api(P[0], '/tournaments/friendly', { name: 'ห้องมีรางวัล', size: 4, maxLevel: 40, prepSeconds: 300 });
    await P[0].evaluate(id => tourneyView(id), id);
    await P[0].getByRole('button', { name: '🎁 ตั้งการ์ดรางวัล' }).click();
    const chips = P[0].locator('#tnv button.tn-pzc');
    await chips.nth(0).click(); await chips.nth(0).click(); await chips.nth(1).click();
    await P[0].waitForTimeout(3500);   // the room refreshes every 3 s: the selection must survive
    await P[0].locator('#tnv .tn-pz').scrollIntoViewIfNeeded();
    await P[0].screenshot({ path: `${OUT}/prize-1-pick.png` });
    await P[0].getByRole('button', { name: 'บันทึกรางวัล (3 ใบ)' }).click();
    await P[0].getByRole('button', { name: '✏️ แก้การ์ดรางวัล' }).waitFor();
    const host = await api(P[0], `/tournaments/${id}`, null);
    await api(P[1], `/tournaments/${id}/register`, {});
    await P[1].evaluate(id => tourneyView(id), id);
    await P[1].waitForSelector('#tnv .tn-pzc');
    await P[1].screenshot({ path: `${OUT}/prize-2-player.png` });
    await P[0].getByText('🔒 รางวัลล็อกแล้ว').waitFor({ timeout: 10000 });
    await P[0].locator('#tnv .tn-pz').scrollIntoViewIfNeeded();
    await P[0].screenshot({ path: `${OUT}/prize-3-locked.png` });
    console.log('edit button after someone joined:', await P[0].getByRole('button', { name: '✏️ แก้การ์ดรางวัล' }).count());
    const seen = await P[1].locator('#tnv .tn-pzc').count();
    console.log(JSON.stringify({ prizes: host.cardPrizes.length, seen, botBar: await P[0].locator('#tnv .tn-bots').count(), errors }));
    await browser.close();
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
