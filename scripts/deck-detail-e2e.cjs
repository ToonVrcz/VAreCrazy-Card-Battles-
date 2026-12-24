// Local-only: deck editor card detail (tap image -> detail -> close -> editor state kept).
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8809, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const p = await (await br.newContext({ viewport: { width: 420, height: 860 } })).newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof deckEditor === 'function' && typeof DEFS !== 'undefined' && DEFS.length > 0, null, { timeout: 20000 });
    await p.evaluate(() => deckEditor({ id: null, name: 'ทดสอบ', cards: [], evo: [] })); await p.waitForSelector('#dl .dcg');
    const first = await p.$('#dl .dcg [data-p]'); const id = await first.getAttribute('data-p');
    const nm = await p.evaluate(() => { const t = document.querySelector('#dl .dcg'); const id = t.querySelector('[data-p]').dataset.p; const d = BY[id]; return { shown: t.querySelector('.dcn').textContent, want: dn(d), chain: d.chainName, name: d.name, type: d.type }; });
    ok('tile shows character name, not class', nm.shown === nm.want && (!nm.chain || nm.shown === nm.chain), JSON.stringify(nm));
    await first.click(); await first.click(); const cnt = await p.textContent(`[data-n="${id}"]`); // free cards: one usable copy
    await p.fill('#dq', ''); await p.click('#dl .dcg img >> nth=0'); await p.waitForSelector('#md .box svg, #md .box img, #cl');
    ok('tap card image opens detail', !!(await p.$('#cl')) && !(await p.$('#dl')));
    ok('detail shows no battle action buttons', (await p.locator('.acts button[data-k]').count()) === 0);
    await p.click('#cl'); await p.waitForSelector('#dl .dcg');
    ok('close returns to deck editor', !!(await p.$('#dh')));
    ok('deck contents kept after viewing', (await p.textContent(`[data-n="${id}"]`)) === cnt && +cnt >= 1 && (await p.inputValue('#dn')) === 'ทดสอบ', 'count of first card = ' + (await p.textContent(`[data-n="${id}"]`)));
    await p.evaluate(() => collection()); await p.waitForSelector('[data-cat]', { state: 'attached' });
    const chips = await p.$$eval('[data-cat]', e => e.map(x => x.textContent)); const on = await p.$eval('[data-cat].on', e => e.textContent);
    ok('collection tabs start with Lv.15 then 40/70/99', /15/.test(chips[0]) && /40/.test(chips[1]) && /70/.test(chips[2]) && /99/.test(chips[3]) && /15/.test(on), chips.join(' | '));
    ok('no page errors', errs.length === 0, errs.join('|'));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
