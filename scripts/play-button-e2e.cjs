// Local-only check: the lobby stays as it was; PLAY BATTLE opens a choice of four modes. Never touches production.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8804, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height, btn] of [['desk', 1280, 720, '#lb'], ['land', 844, 390, '#lb'], ['port', 390, 844, '#pvb']]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const home = async () => { await p.goto(BASE + '/play?story=1'); await p.waitForFunction(() => window.arKnown); await p.waitForSelector(btn + ', #gsk'); if (await p.locator('#gsk').count()) await p.click('#gsk'); await p.waitForSelector(btn); await p.waitForTimeout(500); };
      const open = async () => { await p.click(btn); await p.waitForSelector('.psh'); };
      await home(); await open();
      ok(tag + ': PLAY BATTLE shows choices and no game starts', (await p.locator('#app .bar').count()) === 0);
      for (const [id, name] of [['#pspvp', 'ONLINE PVP'], ['#psst', 'STORY'], ['#psbot', 'BOT'], ['#psdk', 'DECK']]) {
        const box = await p.locator(id).isVisible() && await p.locator(id).boundingBox();
        ok(tag + ': ' + name + ' fully on screen', box && box.y >= 0 && box.y + box.height <= height + 1 && box.x >= 0 && box.x + box.width <= width + 1, JSON.stringify(box));
      }
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/choices-${tag}.png` });
      await p.click('#psx'); ok(tag + ': close returns to the same lobby', (await p.locator('.psh').count()) === 0 && (await p.locator(btn).isVisible()));
      await open(); await p.click('#pspvp');
      ok(tag + ': PVP lists quick / create / code / public', (await p.locator('#psq, #psc, #psj, #psr').count()) === 4);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/pvp-${tag}.png` });
      await p.click('#psbk'); ok(tag + ': back shows the four modes again', await p.locator('#psbot').isVisible());
      await p.click('#pspvp'); await p.click('#psj'); ok(tag + ': join by code opens', (await p.locator('.jcp #jcx').count()) === 1);
      await home(); await open(); await p.click('#pspvp'); await p.click('#psr'); await p.waitForFunction(() => /ห้องสาธารณะ/.test(document.querySelector('#md').innerText)); ok(tag + ': public rooms opens', true);
      await home(); await open(); await p.click('#pspvp'); await p.click('#psc'); await p.waitForSelector('#rgo'); ok(tag + ': create room opens', true);
      await home(); await open(); await p.click('#psdk'); await p.waitForTimeout(800); ok(tag + ': deck page opens', (await p.locator('.psh, .c-play, #pvb').count()) === 0 && /เด็ค/.test(await p.innerText('#md')), await p.getAttribute('#md', 'class'));
      await home(); await open(); await p.click('#psst'); await p.waitForTimeout(800); ok(tag + ': story opens', (await p.locator('.psh').count()) === 0 && /STORY|Story|เนื้อเรื่อง|FOLLOW|Follow/.test(await p.innerText('body')));
      await home(); await open(); await p.click('#psbot'); await p.waitForSelector('#app .bar'); ok(tag + ': bot game starts', true);
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); srv.kill(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
