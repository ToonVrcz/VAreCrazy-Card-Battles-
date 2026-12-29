// Local-only browser check of Adventure Mode Region 1 (scripts/playtest-server.ts, in-memory DB). Never touches production.
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8803, BASE = `http://127.0.0.1:${PORT}`; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  const mk = async (vp) => { const c = await br.newContext({ ...devices['Pixel 5'], ...(vp ? { viewport: vp, isMobile: false } : {}) }); await c.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); } catch (e) {} }); const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(BASE + '/play?adv=1&story=1'); await p.waitForFunction(() => typeof advEntry === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); await p.waitForTimeout(1500); return p; };
  const shot = async (p, n) => { await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/adv-${n}.png` }); };
  try {
    for (const [tag, vp] of [['land', { width: 1280, height: 720 }], ['port', null], ['phoneland', { width: 844, height: 390 }]]) {
      const p = await mk(vp);
      ok(tag + ': Adventure button is visible with ?adv=1', await p.evaluate(() => [...document.querySelectorAll('[data-adv]')].some(b => b.offsetParent !== null)));
      await p.evaluate(() => advEntry()); await p.waitForSelector('#stv .adv-pick', { timeout: 15000 }); ok(tag + ': guide picker shows 4 guides', (await p.locator('#stv .adv-pc').count()) === 4); await shot(p, tag + '-pick');
      ok(tag + ': guide picture fills the card, upper half shown', await p.evaluate(() => [...document.querySelectorAll('#stv .adv-pc')].every(c => { const i = c.querySelector('.adv-body'), a = i.getBoundingClientRect(), b = c.getBoundingClientRect(), s = getComputedStyle(i); return a.width >= b.width - 6 && s.objectFit === 'cover' && s.objectPosition.split(' ')[1] === '0%' && a.height >= 130; })));
      await p.locator('#stv .adv-pc').first().click(); await p.waitForSelector('#stv .adv-map', { timeout: 15000 }); ok(tag + ': map shows 6 stages', (await p.locator('#stv .adv-nd').count()) === 6);
      ok(tag + ': only stage 1-01 is open at first', (await p.locator('#stv .adv-nd:not([disabled])').count()) === 1); await shot(p, tag + '-map');
      await p.locator('#stv .adv-nd.cur').click(); await p.waitForSelector('#stv .adv-det'); await shot(p, tag + '-stage');
      await p.evaluate(() => { tutMarkDone(0); tutMarkDone(1); }); await p.evaluate(() => advHome()); await p.waitForSelector('#stv .adv-map'); await p.waitForTimeout(600);
      ok(tag + ': after tutorials, 1-03 is open', (await p.locator('#stv .adv-nd:not([disabled])').count()) === 3);
      await p.evaluate(() => { STV.cleared = new Set(['a1-03', 'a1-04', 'a1-05']); advStage(5); }); await p.waitForSelector('#stv .adv-det'); ok(tag + ': boss page names GUIDETEN and the card reward', /GUIDETEN/.test(await p.innerText('#stv')) && /2\/3/.test(await p.innerText('#stv'))); await shot(p, tag + '-boss');
      await p.evaluate(() => { STV.cleared = new Set(); advRegion(0); advMap(); }); await p.waitForSelector('#stv .adv-rt'); ok(tag + ': region 2 tab is locked before the first boss', (await p.locator('#stv .adv-rb:disabled').count()) === 1);
      await p.evaluate(() => { STV.cleared = new Set(['a1-03', 'a1-04', 'a1-05', 'a1-06']); advRegion(1); advMap(); }); await p.waitForSelector('#stv .adv-nd'); ok(tag + ': region 2 map has 6 stages and a Battle Frontier title', (await p.locator('#stv .adv-nd').count()) === 6 && /ชายแดนสงคราม/.test(await p.innerText('#stv'))); await shot(p, tag + '-r2map');
      await p.evaluate(() => advStage(5)); await p.waitForSelector('#stv .adv-det'); ok(tag + ': region 2 boss page names BADGUY', /BADGUY/.test(await p.innerText('#stv'))); await shot(p, tag + '-r2boss');
      await p.evaluate(() => { advRegion(0); STV.cleared = new Set(['a1-03', 'a1-04', 'a1-05']); }); 
      await p.evaluate(() => advBook()); await p.waitForSelector('#stv .adv-bk'); await shot(p, tag + '-book');
      await p.evaluate(() => { STV.cleared = new Set(); advStage(2); }); await p.waitForSelector('#stv .adv-det'); await p.locator('#stv .stm-pri').click(); await p.waitForSelector('#stv .stm-confirm', { timeout: 10000 }); ok(tag + ': stage 1-03 goes to deck preparation', true);
      await p.locator('#stv .stm-confirm').click(); await p.locator('#stv .stm-pri').click(); await p.waitForSelector('body.ingame', { state: 'attached', timeout: 30000 }); ok(tag + ': the duel starts', true); await shot(p, tag + '-duel');
    }
    ok('no page errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  } catch (e) { console.log('ERROR', e.message); out.push(false); }
  await br.close(); srv.kill(); console.log(out.every(Boolean) ? 'ALL PASS' : 'SOME FAILED'); process.exit(out.every(Boolean) ? 0 : 1);
})();
