// Local-only browser check of the Admin "กราฟิก" page. In-memory DB; never touches production.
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
    await p.click('button[data-nk=gfx]'); await p.waitForSelector('[data-el=fire] input[data-k=c]');
    ok('page shows 12 elements + 7 scenes', (await p.locator('[data-el]').count()) === 12 && (await p.locator('[data-en]').count()) === 7);
    await p.locator('[data-el=fire] input[data-k=c]').evaluate(e => { e.value = '#00ff00'; e.dispatchEvent(new Event('input')); });
    await p.locator('[data-en=ember] input[data-k=parts]').fill('7');
    await p.click('#gsv'); await p.waitForTimeout(700);
    const c = await (await fetch(BASE + '/api/play/gfx-config')).json();
    ok('saved config is public and only holds changes', c.elements.fire && c.elements.fire.c === '#00ff00' && Object.keys(c.elements).length === 1 && c.environments.ember.parts === 7 && Object.keys(c.environments).length === 1, JSON.stringify(c).slice(0, 120));
    await p.reload(); await p.waitForSelector('#nav'); await p.click('#hb').catch(() => {}); await p.click('button[data-nk=gfx]'); await p.waitForSelector('[data-el=fire] input[data-k=c]');
    ok('reload keeps value', (await p.locator('[data-el=fire] input[data-k=c]').inputValue()) === '#00ff00');
    await p.locator('[data-el=fire] [data-rs]').click(); await p.click('#gsv'); await p.waitForTimeout(700);
    const c2 = await (await fetch(BASE + '/api/play/gfx-config')).json();
    ok('reset drops the override', !c2.elements.fire);
    await p.screenshot({ path: '/tmp/admin-gfx.png' });
    ok('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
