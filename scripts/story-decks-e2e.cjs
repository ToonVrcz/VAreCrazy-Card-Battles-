// Local-only browser check of the Admin "Story Deck ศัตรู" page. In-memory DB; never touches production.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8802, BASE = `http://127.0.0.1:${PORT}`; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_SIGNATURE: '1', E2E_SIGNATURE_PUBLISHED: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 120000); });
  const br = await chromium.launch(), errs = [];
  try {
    const p = await (await br.newContext({ viewport: { width: 420, height: 900 } })).newPage();
    p.on('pageerror', e => errs.push(String(e.stack || e).split('\n').slice(0, 3).join(' <- ')));
    p.on('dialog', d => d.accept());
    await p.goto(BASE + '/'); await p.waitForSelector('#e');
    await p.fill('#e', 'e2e@local'); await p.fill('#p', 'e2e-password-123'); await p.click('#go');
    await p.waitForSelector('#q');
    await p.waitForSelector('[data-nk=sdk]', { state: 'attached' }); await p.waitForTimeout(2000); // let the dashboard finish rendering first
    await p.evaluate(() => document.querySelector('[data-nk=sdk]').click());
    await p.waitForSelector('#sdq');
    ok('page lists seeded decks', /final-godwa|GOD WA/i.test(await p.innerText('#app')) && /ใช้ในเนื้อเรื่อง/.test(await p.innerText('#app')));
    await p.fill('#sdq', 'PK'); await p.waitForSelector('.sd-e');
    await p.locator('.sd-e').first().click(); await p.waitForSelector('#sds');
    ok('editor shows 40/40', /40\/40/.test(await p.innerText('#app')));
    await p.locator('[data-k=deck][data-d="-1"]').first().click();
    ok('minus makes it 39/40 and save is rejected', /39\/40/.test(await p.innerText('#app')));
    await p.click('#sds'); await p.waitForTimeout(800);
    ok('server rejects 39 cards (stays on editor)', await p.locator('#sds').count() === 1);
    await p.fill('#sda', 'SPL-001'); await p.click('#sdadd');
    ok('add card back to 40/40', /40\/40/.test(await p.innerText('#app')));
    await p.click('#sds'); await p.waitForSelector('#sdq');
    ok('saved and back to list', true);
    ok('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
