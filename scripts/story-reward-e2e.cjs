// Local-only: every button of the Story reward draw is on screen without scrolling (owner report 2026-12-30: landscape phone).
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8822, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['wide', 873, 393], ['short', 740, 320], ['small', 667, 375], ['port', 390, 844], ['p360', 360, 640], ['pc', 1600, 900]]) for (const dup of [false, true]) {
      const c = await br.newContext({ viewport: { width, height }, hasTouch: tag !== 'pc' }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_intro', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      await p.route('**/api/play/story/*/rare-draw*', async r => { const card = r.request().method() === 'POST'; const x = card ? await p.evaluate(() => { const d = DEFS.find(c => c.type === 'trap' && c.img); return { id: d.id, name: d.name }; }) : 0; await r.fulfill({ json: card ? { card: { ...x, tier: 'rare', dup, refund: dup ? 40 : 0 } } : { eligible: true } }); });
      await p.goto(BASE + '/play?story=1'); await p.waitForFunction(() => window.arKnown && ME.ok); await p.waitForTimeout(700);
      const seen = async n => { const r = await p.evaluate(() => { const b = document.querySelector('#md .box').getBoundingClientRect(); return [...document.querySelectorAll('#md .box button, #md .box p, #md .box img')].map(e => { const q = e.getBoundingClientRect(); return { t: e.tagName + ' ' + e.textContent.slice(0, 14), in: q.width > 20 && q.height > 10 && q.top >= Math.max(0, b.top) && q.bottom <= Math.min(innerHeight, b.bottom) && q.left >= 0 && q.right <= innerWidth }; }); }); ok(`${tag}${dup ? ' duplicate' : ''}: ${n}`, r.length > 2 && r.every(x => x.in), r.filter(x => !x.in).map(x => x.t).join(' | ')); if (SHOTS) await p.screenshot({ path: `${SHOTS}/sr-${n.split(' ')[0]}-${tag}${dup ? '-dup' : ''}.png` }); };
      await p.evaluate(() => { stRareDraw('lalaping', 'normal'); }); await p.waitForSelector('#md .box .acts button'); await p.waitForTimeout(300); await seen('before the draw');
      await p.locator('#md .box button', { hasText: 'สุ่มเลย' }).click(); await p.waitForSelector('.rvl'); await p.waitForTimeout(1800);
      await p.click('#rvx');
      await p.waitForSelector('#md .box img'); await p.waitForTimeout(500); await seen('reward card and buttons');
      await p.locator('#md .box button', { hasText: 'กลับ' }).click(); await p.waitForTimeout(500); ok(`${tag}: back leaves the reward`, !(await p.locator('#md .srw').count())); await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
