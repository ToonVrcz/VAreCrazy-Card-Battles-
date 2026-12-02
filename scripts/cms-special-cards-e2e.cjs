// Local-only: Admin CMS handles Board Element / rare field cards (categories, editor with element + DEF, empty link, economy list). In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8817, BASE = `http://127.0.0.1:${PORT}`; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_SIGNATURE: '1', E2E_SIGNATURE_PUBLISHED: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const p = await (await br.newContext({ viewport: { width: 420, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(BASE + '/'); await p.waitForSelector('#e'); await p.fill('#e', 'e2e@local'); await p.fill('#p', 'e2e-password-123'); await p.click('#go'); await p.waitForSelector('#q');
    const rows = async cat => { await p.evaluate(c => { window.__c = c }, cat); const r = await p.evaluate(async () => { const l = await (await fetch('/api/cards', { headers: { authorization: 'Bearer ' + (localStorage.getItem('tok') || localStorage.getItem('token') || '') } })).json().catch(() => null); return Array.isArray(l) ? l.length : -1 }); return r };
    ok('category chips exist for elem + rare', await p.evaluate(() => typeof CATS !== 'undefined' && CATS.some(c => c[0] === 'elem') && CATS.some(c => c[0] === 'rare')));
    const cnt = await p.evaluate(async () => { const r = {}; try { const l = await api('/cards'); for (const k of ['sig', 'elem', 'rare', 'spell', 'trap']) r[k] = (l.cards || l).filter(c => inCat(c, k)).length; } catch (e) { r.err = String(e) } return r });
    ok('inCat splits cards: sig 39, elem 20, rare 4', cnt.sig === 39 && cnt.elem === 20 && cnt.rare === 4, JSON.stringify(cnt));
    await p.fill('#q', 'SPL-036'); await p.locator('.card', { hasText: 'กระดานธาตุไฟ' }).first().click(); await p.waitForSelector('#sup', { timeout: 8000 });
    ok('editor shows element select = fire and DEF input, link empty', (await p.inputValue('#sup select[data-f=element]')) === 'fire' && (await p.inputValue('#sup input[data-f=def]')) === '5' && (await p.inputValue('#sup input[data-f=link]')) === '');
    ok('editor title names field-level card', /การ์ดระดับสนาม/.test(await p.innerText('#sup')));
    ok('no page errors', errs.length === 0, errs.join('|'));
  } finally { await br.close(); srv.kill(); }
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
