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
    await p.click('button[data-nk=cards]').catch(() => {}); await p.waitForTimeout(800);
    await p.locator('#app .card').first().evaluate(e => e.click()); await p.waitForSelector('#cmp label');
    const t = await p.innerText('#cmp');
    ok('compat panel shows engine verdict + labelled sections', /เอนจินรองรับ/.test(t) && /ใช้ในเกมจริง/.test(t) && /ข้อมูลออกแบบ/.test(t), t.slice(0, 120).replace(/\n/g, ' '));
    await p.locator('select[data-k=card_type]').selectOption('item'); await p.waitForTimeout(200);
    ok('switching type to item warns engine unsupported', /ยังไม่รองรับ/.test(await p.innerText('#cmp')));
    await p.screenshot({ path: '/tmp/admin-cmp.png' });
    ok('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
