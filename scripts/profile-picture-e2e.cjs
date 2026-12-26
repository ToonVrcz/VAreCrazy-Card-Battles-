// Local only: lobby profile panel opens the profile page; a player uploads a picture and it shows. Usage: PORT=8827 node scripts/profile-picture-e2e.cjs
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8827, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  let fail = 0; const ok = (n, v) => { if (!v) fail = 1; console.log((v ? 'PASS ' : 'FAIL ') + n); };
  try {
    await new Promise((res, rej) => { srv.stdout.on('data', d => String(d).includes('READY') && res()); srv.on('exit', () => rej(new Error('server exited'))); setTimeout(() => rej(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true })).newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch {} });
    await page.goto(`${BASE}/play`); await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
    await page.evaluate(() => lobby()); await page.waitForTimeout(700);
    await page.locator('[data-hub-who]').click(); await page.waitForSelector('#avfile', { state: 'attached', timeout: 15000 });
    ok('tap on the profile panel opens the profile page', true);
    // a wide 600x300 picture: the page must crop it to a square
    const big = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 600, 300); x.fillStyle = '#3c3'; x.fillRect(150, 0, 300, 300); return c.toDataURL('image/png').split(',')[1]; });
    await page.setInputFiles('#avfile', { name: 'me.png', mimeType: 'image/png', buffer: Buffer.from(big, 'base64') });
    await page.waitForFunction(() => ME.avatar && /\/media\/player-/.test(ME.avatar.path), null, { timeout: 15000 });
    ok('upload sets the profile picture', true);
    await page.waitForTimeout(800);
    ok('profile page shows it', await page.evaluate(() => { const i = document.querySelector('.pfav'); return !!i && /\/media\/player-/.test(i.src) && i.naturalWidth === 256 && i.naturalHeight === 256; }));
    await page.screenshot({ path: '/tmp/audit/profile.png' });
    const chooser = page.waitForEvent('filechooser', { timeout: 5000 }).then(() => true, () => false); await page.locator('.pfavb').click(); ok('tapping the picture opens the file picker', await chooser);
    await page.locator('#avg').scrollIntoViewIfNeeded(); await page.screenshot({ path: '/tmp/audit/profile2.png' });
    await page.setInputFiles('#avfile', { name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await page.waitForTimeout(1200);
    ok('a broken file shows a message and keeps the old picture', await page.evaluate(() => /เปิดรูปนี้ไม่ได้/.test(document.getElementById('md').textContent) && /\/media\/player-/.test(ME.avatar.path)));
    ok('no page errors', errors.length === 0);
    await browser.close();
  } catch (e) { console.log('FAIL ' + e.message.split('\n')[0]); fail = 1; }
  stop(); process.exit(fail);
})();
