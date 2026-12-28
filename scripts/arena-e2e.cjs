// Local-only check of ลานประลอง: enter, pick a partner, get 40 cards, fight the server bot, use the ultimate, get the result card. Never touches production.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8806, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: '1' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height, lb] of [['land', 844, 390, '#lb'], ['port', 390, 844, '#pvb'], ['desk', 1280, 720, '#lb']]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
      await p.goto(BASE + '/play?arena=1'); await p.waitForSelector(lb + ', #gsk'); if (await p.locator('#gsk').count()) await p.click('#gsk');
      await p.click(lb); await p.waitForSelector('.psh'); await shot('a0-sheet');
      await p.click('.psh [data-arena]'); await p.waitForSelector('.arbox .artl');
      ok(tag + ': every partner tile names its ultimate, none chosen yet', (await p.locator('.arbox .artl .arut').count()) === (await p.locator('.arbox .artl').count()) && (await p.locator('#arok').isDisabled()));
      await p.locator('.arbox .artl').first().click(); ok(tag + ': choosing a card shows its ultimate', /บุก|ยื้อ|ดวง/.test(await p.innerText('#arult'))); await shot('a1-pick');
      await p.click('#arok'); await p.waitForSelector('#arin');
      ok(tag + ': got 40 cards', /40 ใบ/.test(await p.innerText('.arbox'))); await shot('a2-cards');
      await p.click('#arin'); await p.waitForSelector('#argo'); await shot('a3-home');
      await p.locator('.arbox .artl:not(.no)').first().click(); await p.waitForSelector('.dtl .arult'); await shot('a3-detail');
      ok(tag + ': card details say the ultimate', /ท่าไม้ตาย/.test(await p.innerText('.dtl')));
      await p.click('#cl'); ok(tag + ': closing details returns to the arena page', await p.locator('#argo').isVisible());
      await p.click('#argo'); await p.waitForSelector('#app .bar'); await p.waitForSelector('#ptn', { timeout: 15000 });
      ok(tag + ': battle shows the partner', true); await p.waitForTimeout(1200); await shot('a4-battle');
      const box = await p.locator('#ptn img').boundingBox();
      ok(tag + ': partner badge on screen', box && box.x >= 0 && box.y >= 0 && box.y + box.height <= height);
      // ultimate ready: ask the page to render it as charged (the server rule itself is covered by the API tests)
      await p.evaluate(() => { G.players[0].partner.points = 5; G.active = 0; render(); }); await shot('a5-ready');
      ok(tag + ': ultimate button appears when charged', (await p.locator('#ultb').count()) === 1);
      // surrender ends the game and shows the arena result
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }).then(() => pollNow()));
      await p.waitForSelector('#aragain', { timeout: 15000 }); await shot('a6-end');
      ok(tag + ': arena result screen', /แพ้/.test(await p.innerText('.arbox')));
      await p.click('#arhome'); await p.waitForSelector('#argo'); ok(tag + ': back to the arena page', true);
      await p.click('[data-back="lobby"]'); ok(tag + ': back to the lobby', (await p.locator('.arbox, #ptn').count()) === 0 && await p.locator(lb).isVisible());
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
