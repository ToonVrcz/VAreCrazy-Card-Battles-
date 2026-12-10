// Local-only browser check of the Admin "เด็คแนะนำ" page. In-memory DB; never touches production.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8801, BASE = `http://127.0.0.1:${PORT}`; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const p = await (await br.newContext({ viewport: { width: 420, height: 900 } })).newPage();
    p.on('pageerror', e => errs.push(String(e.stack || e).split('\n').slice(0, 3).join(' <- ')));
    await p.goto(BASE + '/'); await p.waitForSelector('#e');
    await p.fill('#e', 'e2e@local'); await p.fill('#p', 'e2e-password-123'); await p.click('#go');
    await p.waitForSelector('#nav');
    await p.click('#hb').catch(() => {});
    await p.click('button[data-nk=sd]'); await p.waitForSelector('#app .card, #app p');
    const t = await p.innerText('#app');
    ok('page lists the two official decks', /ละลายเกาะ/.test(t) && /หลุมพลาง/.test(t) && (t.match(/ทางการ/g) || []).length >= 2, t.slice(0, 80).replace(/\n/g, ' '));
    await p.locator('.card', { hasText: 'ละลายเกาะ' }).locator('button[data-a=vis]').click(); await p.waitForTimeout(600);
    ok('hide marks the deck as hidden', /ซ่อนอยู่/.test(await p.innerText('#app')));
    const pub = await (await fetch(BASE + '/api/play/decks/shared')).json();
    ok('hidden deck disappears from the player list', pub.length === 1, 'n=' + pub.length);
    await p.locator('.card', { hasText: 'ละลายเกาะ' }).locator('button[data-a=vis]').click(); await p.waitForTimeout(600);
    ok('show again restores it', !/ซ่อนอยู่/.test(await p.innerText('#app')) && (await (await fetch(BASE + '/api/play/decks/shared')).json()).length === 2);
    await p.screenshot({ path: '/tmp/admin-sd.png' });
    ok('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
