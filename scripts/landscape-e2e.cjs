// Local-only: landscape pages (Collection / Deck builder / Shop) scroll down, not right; side panel shows the Signature; Signature must be bought.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8813, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [w, h] of [[844, 390], [1280, 720]]) {
      const p = await (await br.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof collection === 'function' && DEFS.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(1200);
      const noRight = () => p.evaluate(() => { const b = document.querySelector('.pgbx>.box'); return b ? { sw: b.scrollWidth, cw: b.clientWidth } : null });
      await p.evaluate(() => collection()); await p.waitForSelector('#sp .sps'); await p.waitForTimeout(500);
      let m = await noRight(); ok(`${w}: collection has no sideways scroll`, m && m.sw <= m.cw + 2, JSON.stringify(m));
      ok(`${w}: collection side panel shows detail + Signature`, (await p.textContent('#sp')).includes('Signature') && (await p.$$('#sp img')).length >= 2);
      ok(`${w}: collection grid is not pairs-stacked`, (await p.$$('.cgs')).length === 0);
      await p.evaluate(() => { localStorage.setItem('vcz_bg', '3'); }); // advanced categories open after 3 bot games
      await p.evaluate(() => deckEditor({ id: null, name: 't', cards: [], evo: [] })); await p.waitForSelector('#dl .dcg'); await p.waitForTimeout(500);
      m = await noRight(); ok(`${w}: deck builder has no sideways scroll`, m && m.sw <= m.cw + 2, JSON.stringify(m));
      ok(`${w}: deck builder shows side panel`, !!(await p.$('#sp .spt')));
      ok(`${w}: Signature tiles hidden from main list`, await p.evaluate(() => [...document.querySelectorAll('#dl .dcg')].every(x => !BY[x.dataset.id].support)));
      const sid = await p.evaluate(() => { const s = DEFS.find(x => x.support); return s.id });
      await p.evaluate(() => document.querySelector('#dty [data-k="sig"]').click()); // filters are folded on wide screens await p.waitForTimeout(300);
      const dis = await p.evaluate(id => { const t = document.querySelector('#dl [data-id="' + id + '"] [data-p]'); return t && t.disabled }, sid);
      ok(`${w}: unowned Signature cannot be added to a deck`, dis === true);
      const pr = await p.evaluate(id => deckProblem(Array(40).fill(id).map((x, i) => i < 3 ? id : DEFS.find(c => c.type === 'character' && c.level === 15).id)), sid);
      ok(`${w}: deck with unowned Signature is flagged`, /Signature/.test(pr || ''), pr);
      await p.evaluate(() => shop(40)); await p.waitForSelector('.shg .shc'); await p.waitForTimeout(500);
      m = await noRight(); ok(`${w}: shop has no sideways scroll`, m && m.sw <= m.cw + 2, JSON.stringify(m));
      const im = await p.$eval('.shc .shi', e => { const r = e.getBoundingClientRect(); return [r.width, r.height] }); ok(`${w}: shop images are big enough`, im[0] > 40 && im[1] > 40, im.map(Math.round).join('x'));
    }
    ok('no page errors', errs.length === 0, errs.join('|'));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
