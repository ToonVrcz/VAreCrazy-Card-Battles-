// Local-only: the card detail page wires only its own action buttons. Other [data-k] elements (deck editor, filters) keep working. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8853, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const p = await (await br.newContext({ viewport: { width: 844, height: 390 } })).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1') } catch (e) {} });
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof detail === 'function' && DEFS.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => { closeM(); const o = document.createElement('div'); o.id = 'fx'; o.innerHTML = '<button data-k="pt">x</button>'; document.body.appendChild(o); window.__closed = 0; detail(DEFS[0], 'col', 0); });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#fx [data-k]').click()); await p.waitForTimeout(200);
    ok('a button outside the detail page does not close it', await p.evaluate(() => !!document.querySelector('#md .dtt')));
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
