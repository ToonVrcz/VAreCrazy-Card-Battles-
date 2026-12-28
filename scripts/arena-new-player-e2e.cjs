// Local-only: a brand new player while ลานประลอง is ON sees only the arena, builds a deck, buys a card, waits for PvP, sits the exam or says they are ready.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8815, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['port', 390, 844], ['pc', 1920, 1080]]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
      await p.goto(BASE + '/play'); await p.waitForSelector('#arok'); ok(tag + ': a new player lands on the arena, not the lobby', (await p.locator('#lb, #pvb, .lbmain').count()) === 0);
      ok(tag + ': no way back to the other modes before choosing', !(await p.locator('[data-back]').isVisible()));
      ok(tag + ': nothing to choose, the draw button is on screen without scrolling', (await p.locator('.artl').count()) === 0 && await p.evaluate(() => document.querySelector('#arok').getBoundingClientRect().bottom <= innerHeight)); await shot('n0-first');
      await p.click('#arok'); await p.waitForSelector('#arin'); await shot('n0-reveal');
      ok(tag + ': the drawn partner and the way in are on top', await p.evaluate(() => document.querySelector('#arin').getBoundingClientRect().bottom <= innerHeight) && /คู่หูของคุณ/.test(await p.innerText('.arbox')));
      await p.click('#arin'); await p.waitForSelector('#argo'); await shot('n1-home');
      ok(tag + ': arena, PvP, deck, shop, exam and ready are offered', (await p.locator('#argo,#arpvp,#ardk,#arsh,#arex,#arrd').count()) === 6 && !(await p.locator('[data-back]').isVisible()));
      await p.click('#ardk'); await p.waitForSelector('#arsave'); await shot('n2-deck');
      ok(tag + ': the starting cards make a full deck', /^39\/39/.test(await p.innerText('#arcnt')) && (await p.locator('#arsave').isEnabled()), await p.innerText('#arcnt'));
      await p.locator('.ardc.in [data-m]').first().click(); ok(tag + ': taking a card out blocks saving', /^38\/39/.test(await p.innerText('#arcnt')) && (await p.locator('#arsave').isDisabled()));
      await p.click('#arauto'); await p.click('#arsave'); await p.waitForSelector('#argo');
      await p.click('#arsh'); await p.waitForSelector('#arbuy'); await p.click('#arbuy'); await p.waitForSelector('.arget'); await shot('n3-shop');
      ok(tag + ': the shop gives a card', /เข้าคลังแล้ว/.test(await p.innerText('.arbox')));
      await p.click('[data-back="home"]'); await p.waitForSelector('#arpvp'); await p.click('#arpvp'); await p.waitForSelector('#arbot'); await shot('n4-wait');
      ok(tag + ': PvP waits for an opponent', true); await p.click('#arno'); await p.waitForSelector('#argo');
      await p.click('#argo'); await p.waitForSelector('#ptn'); ok(tag + ': a bot battle starts with the saved deck', true);
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }).then(() => pollNow())); await p.waitForSelector('#aragain');
      ok(tag + ': the result offers no lobby while locked', (await p.locator('#arlob').count()) === 0); await p.click('#arhome');
      await p.waitForSelector('#arex'); await p.click('#arex'); await p.waitForSelector('#app .bar'); ok(tag + ': the exam starts a training game', await p.evaluate(() => !!G && G.lrn >= 1));
      // win the last exam game
      await p.evaluate(() => { G.lrn = VCZE.learn.LAST_STAGE; G.winner = 0; lrnOver(true); }); await p.waitForSelector('#arbk2'); await shot('n5-pass');
      ok(tag + ': passing the last exam says so', /สอบผ่าน/.test(await p.innerText('#md')));
      await p.click('#arbk2'); await p.waitForSelector('#argo'); ok(tag + ': a warrior can leave the arena', await p.locator('[data-back]').isVisible() && (await p.locator('#arex').count()) === 0);
      await p.click('[data-back="lobby"]'); await p.waitForTimeout(800); ok(tag + ': and sees the full lobby', (await p.locator('.arbox').count()) === 0); await shot('n6-lobby');
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
