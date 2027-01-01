// Local-only: after an arena win the player taps to draw; nothing about the card shows before the tap (owner 2027-01-02). Never touches production.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8809, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: '1' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['port', 390, 780], ['land', 844, 390], ['small', 667, 375]]) {
      const c = await br.newContext({ viewport: { width, height }, hasTouch: true });
      await c.addInitScript(() => { try { for (const [k, v] of Object.entries({ vcz_portrait: 1, vcz_guide: 1, vcz_intro: 1, vcz_arena_guide: 1, vcz_anim: 'off' })) localStorage.setItem(k, v); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      await p.goto(BASE + '/play?arena=1'); await p.waitForFunction(() => window.arKnown && ME.ok); await p.evaluate(() => { closeM(); start(); }); await p.waitForFunction(() => G && G.active === 0 && !busy);
      const name = await p.evaluate(() => { const id = 'CHOIR-SISTER-015'; G.winner = 0; ON = { code: 'A1', arena: { result: { card: { id }, points: 10 } } }; render(); return BY[id].chainName || BY[id].name; });
      await p.waitForSelector('#ardraw'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/draw-before-${tag}.png` });
      const before = await p.evaluate(() => ({ text: document.querySelector('#md .arbox').innerText, html: document.querySelector('#md .arbox').innerHTML, again: !!document.querySelector('#aragain')?.offsetParent, home: !!document.querySelector('#arhome')?.offsetParent }));
      ok(tag + ': the card is not shown before the tap', !before.text.includes(name) && !before.html.includes('CHOIR-SISTER'), before.text.replace(/\n/g, ' | '));
      ok(tag + ': drawing is the only button', !before.again && !before.home);
      const r = await p.locator('#ardraw').boundingBox(); ok(tag + ': the draw button is on screen', r && r.y >= 0 && r.y + r.height <= height + 1, r && `${Math.round(r.y)}+${Math.round(r.height)}`);
      await p.tap('#ardraw'); await p.waitForSelector('.arget.new img'); if (SHOTS) await p.screenshot({ path: `${SHOTS}/draw-after-${tag}.png` });
      ok(tag + ': the tap shows the card', (await p.innerText('.arget')).includes(name) && (await p.locator('#ardraw').count()) === 0);
      ok(tag + ': the card picture loaded', await p.waitForFunction(() => { const i = document.querySelector('.arget img'); return i.complete && i.naturalWidth > 0; }).then(() => true, () => false));
      ok(tag + ': the other buttons come back', await p.locator('#aragain').isVisible() && await p.locator('#arhome').isVisible());
      await p.evaluate(() => render()); ok(tag + ': a redraw keeps the drawn card', (await p.locator('#ardraw').count()) === 0 && (await p.locator('.arget img').count()) === 1);
      await p.evaluate(() => { G.winner = 1; ON = { code: 'A2', arena: { result: { points: 0 } } }; render(); }); await p.waitForFunction(() => /แพ้/.test(document.querySelector('#md .arbox').innerText));
      ok(tag + ': a loss has nothing to draw and keeps its buttons', (await p.locator('#ardraw').count()) === 0 && await p.locator('#arhome').isVisible());
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
