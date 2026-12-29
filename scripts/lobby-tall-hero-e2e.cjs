// Local-only check: a tall Admin hero picture fills the top of the portrait lobby; a wide one keeps the picture-above-button layout.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8806, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS, TALL = process.env.TALL_IMG; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const svg = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#7a3fd0"/></svg>`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, w, h, tall] of [['tall-360', 360, 668, true], ['tall-412', 412, 800, true], ['tall-393', 393, 787, true], ['wide-360', 360, 668, false]]) {
      const c = await br.newContext({ viewport: { width: w, height: h } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      await p.route('**/api/play/images', r => r.fulfill({ json: { items: { lobby_hero: { path: '/media/e2e-hero.img' } } } }));
      await p.route('**/media/e2e-hero.img', r => tall && TALL ? r.fulfill({ path: TALL, contentType: 'image/webp' }) : r.fulfill({ body: tall ? svg(1024, 1536) : svg(1536, 874), contentType: 'image/svg+xml' }));
      await p.goto(BASE + '/play'); await p.waitForFunction(() => window.arKnown); await p.waitForSelector('#pvb, #gsk'); if (await p.locator('#gsk').count()) await p.click('#gsk');
      await p.waitForSelector('#pvb'); await p.waitForTimeout(1500);
      const s = await p.evaluate(() => { const m = document.querySelector('#md'), hero = m.querySelector('.pvhero'); return { tall: m.classList.contains('pvtall'), layer: getComputedStyle(hero, '::after').display, pic: getComputedStyle(hero).backgroundImage.includes('e2e-hero') }; });
      if (tall) ok(tag + ': tall picture is the hero background itself', s.tall && s.pic && s.layer === 'none', JSON.stringify(s));
      else ok(tag + ': wide picture keeps the picture-above-button layout', !s.tall && s.layer !== 'none', JSON.stringify(s));
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${tag}.png` });
      const n = await p.evaluate(() => { const m = document.querySelector('#md'); const nav = m.querySelector('.pvnav'); const ev = m.querySelector('.pvev'); m.scrollTop = m.scrollHeight; const r = ev.getBoundingClientRect(); const x = { nav: !!nav && nav.offsetParent !== null, evH: Math.round(r.height), evBottom: Math.round(r.bottom), vh: innerHeight }; m.scrollTop = 0; return x; });
      ok(tag + ': no bottom bar on the lobby', !n.nav, JSON.stringify(n));
      ok(tag + ': events panel is reachable in full', n.evH > 60 && n.evBottom <= n.vh + 1, JSON.stringify(n));
      await p.click('#pvb'); ok(tag + ': Play Battle still opens', (await p.locator('.psh').count()) === 1);
      await p.click('#psx'); await p.click('.pvtl [data-t="col"]'); await p.waitForSelector('.pvnav');
      const o = await p.evaluate(() => { const r = document.querySelector('.pvnav').getBoundingClientRect(); return r.height > 30 && r.bottom <= innerHeight + 1; });
      ok(tag + ': other pages keep the bottom bar', o);
      await c.close();
    }
    ok('no page errors', !errs.length, errs.join('; '));
  } finally { await br.close(); srv.kill(); }
  process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
