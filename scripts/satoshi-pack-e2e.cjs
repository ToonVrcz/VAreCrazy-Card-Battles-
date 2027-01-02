// Local-only browser check of the SATOSHI pack: shop banner, pack page, deck filter, card pictures. The draw list is faked (the in-memory database has no pack rows).
// Usage: PORT=8823 node scripts/satoshi-pack-e2e.cjs   (needs `PORT=8823 npx tsx scripts/playtest-server.ts` running)
const { chromium } = require('/opt/npm-tools/node_modules/playwright'), fs = require('node:fs');
const PORT = process.env.PORT || 8823, BASE = `http://127.0.0.1:${PORT}`, OUT = process.env.OUT || '/tmp/pks'; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' | ' + i : '')); };
const up = ['113_satoshi_pack', '114_satoshi_pack_part2'].map(f => fs.readFileSync('db/migrations/' + f + '.up.sql', 'utf8')).join(), ids = [...new Set([...up.matchAll(/'((?:SPL|TRP|FUS)-\d{3}|[A-Z-]+-015)'/g)].map(m => m[1]))];
(async () => {
  const br = await chromium.launch(), errs = [], miss = [];
  try { for (const [nm, vp] of Object.entries({ land: { width: 844, height: 390 }, port: { width: 390, height: 844 }, pc: { width: 1366, height: 768 } })) {
    const c = await br.newContext({ viewport: vp, hasTouch: nm !== 'pc', isMobile: nm !== 'pc' }); await c.addInitScript(() => { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_portrait', '1'); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(nm + ' ' + e.message)); p.on('response', r => { if (r.status() >= 400 && /assets\/(cards|shop)/.test(r.url())) miss.push(r.url()); });
    let packs = ['satoshi', 'lalaping', 'follow-you']; const sent = [];
    await p.route('**/api/play/draw', async r => { if (r.request().method() !== 'GET') { const b = r.request().postDataJSON(); sent.push(b); return r.fulfill({ json: { cards: [{ id: b.pack === 'satoshi' ? 'LAMP-NURSE-015' : 'SPL-001', name: 'x', type: 'spell', tier: 'common', owned: 1 }], spent: 200, refunded: 0, ...(b.pack ? { pack: b.pack } : {}) } }); } const res = await r.fetch(), j = await res.json(); const ty = i => /^SPL/.test(i) ? 'spell' : /^TRP/.test(i) ? 'trap' : /^FUS/.test(i) ? 'fusion' : 'character';
      j.pool = [...j.pool, ...ids.map((i, k) => ({ id: i, name: 'class of ' + i, type: ty(i), tier: k % 4 ? 'common' : 'rare', pack: 'satoshi', owned: k % 3 ? 0 : 1, cap: 2 })), { id: 'COPTER-015', name: 'x', type: 'character', tier: 'common', pack: 'follow-you', owned: 0, cap: 2 }]; j.packs = packs.map(id => ({ id, coin: 100, count: 20, points: 200 })); await r.fulfill({ response: res, json: j }); });
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof shop === 'function' && ME.ok, null, { timeout: 60000 }); await p.waitForTimeout(800);
    const shot = n => p.screenshot({ path: `${OUT}/${nm}-${n}.png` });
    await p.evaluate(async () => { SHCAT = 'packs'; await shop(40); }); await p.waitForSelector('.pkb'); await p.waitForTimeout(600); ok(nm + ': four draw banners', await p.locator('.pkb').count() === 4); await shot('shop');
    await p.locator('.pkb', { hasText: 'SATOSHI' }).first().click(); await p.waitForSelector('.drbox'); await p.waitForTimeout(700); { const t = await p.innerText('.drbox'); ok(nm + ': characters show their own name and type', /Page Sprite/.test(t) && !/class of/.test(t) && /ตัวละคร Lv\.15/.test(t)); } ok(nm + ': pack page title', /แพ็ก SATOSHI/.test(await p.innerText('.drbox')) && await p.evaluate(() => { const b = document.querySelector('#drh').getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(document.querySelector('.drbox h3')); return r.getBoundingClientRect().left >= b.right; })); await shot('pack');
    // "draw again" and "back" on the result page stay in the pack that was drawn from (owner 2026-12-30: SATOSHI went to Follow You)
    const title = { satoshi: /แพ็ก SATOSHI/, 'follow-you': /Follow You/i, none: /แท่นอัญเชิญ/ };
    for (const k of ['satoshi', 'follow-you', 'none']) for (const b of ['#dra', '#drh3']) { await p.evaluate(async x => { ME.points = 9999; const f = refreshMe; await drawView('', x === 'none' ? null : x); void f; }, k); await p.waitForSelector('.drbox #dr1');
      await p.evaluate(() => { document.querySelector('#dr1').disabled = false; }); await p.click('#dr1'); await p.click('#dok'); await p.waitForSelector('#rvx'); await p.click('#rvx'); await p.waitForSelector('#dra'); await p.evaluate(q => document.querySelector(q).click(), b); await p.waitForSelector('.drbox #dr1'); const h = await p.innerText('.drbox h3');
      ok(`${nm}: ${k}: ${b === '#dra' ? 'draw again' : 'back'} opens the same pack`, title[k].test(h) && (sent.at(-1).pack || 'none') === k, h); }
    const all = await p.evaluate(async l => (await Promise.all(l.map(i => fetch('/assets/cards/' + i + '.jpg').then(r => r.ok && BY[i] ? null : i)))).filter(Boolean), [...ids]); ok(nm + ': every card is known and has a picture', !all.length, all.join(' '));
    packs = ['follow-you']; await p.evaluate(async () => { SHCAT = 'packs'; await shop(40); }); await p.waitForTimeout(400); ok(nm + ': no banner while the server does not sell it', await p.locator('.pkb').count() === 2);
    await p.evaluate(async () => { PKS = null; COLPK = ''; }); await p.evaluate(() => deckEditor({ name: 't', cards: [], evo: null }));
    if (await p.locator('[data-dpk]').count()) { await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('[data-dpk=satoshi]').click()); await p.waitForTimeout(500); ok(nm + ': deck filter shows the pack', await p.evaluate(() => COLPK === 'satoshi' && document.querySelector('[data-dpk=satoshi]').getAttribute('aria-pressed') === 'true')); await shot('deck'); } else console.log('NOTE deck page not opened', nm);
    for (const i of ['SPL-118', 'TRP-092', 'FUS-010', 'FUS-013']) { await p.evaluate(i => detail(BY[i], 'shop', 0), i); await p.waitForTimeout(400); await shot('card-' + i); if (/^FUS/.test(i)) console.log(i, (await p.innerText('#md')).match(/ยังไม่เปิดใช้งาน[^\n]*/)?.[0] ?? 'clean'); }
    await c.close(); }
    ok('no page errors', !errs.length, errs.slice(0, 3).join(' ; ')); ok('no missing pictures', !miss.length, miss.slice(0, 3).join(' '));
  } catch (e) { ok('script', false, e.message.slice(0, 400)); } finally { await br.close(); process.exit(bad ? 1 : 0); }
})();
