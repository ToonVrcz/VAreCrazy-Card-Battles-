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
    for (const [tag, width, height, lb] of [['android', 890, 400, '#lb'], ['small', 667, 375, '.arlb'], ['land', 844, 390, '#lb'], ['port', 390, 844, '#pvb'], ['desk', 1280, 720, '#lb'], ['pc1366', 1366, 768, '#lb'], ['pc1920', 1920, 1080, '#lb']]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
      await p.goto(BASE + '/play?arena=1'); await p.waitForSelector('#gsk'); await p.click('#gsk');   // a new browser always gets the welcome screen
      if (tag !== 'small') { await p.click(lb); await p.waitForSelector('.psh'); }
      await shot('a0-sheet');
      await p.click(tag === 'small' ? '.arlb' : '.psh [data-arena]');
      await p.waitForSelector('#arok'); ok(tag + ': nothing to choose, one draw button', (await p.locator('.arbox .artl').count()) === 0); await shot('a1-pick');
      ok(tag + ': an existing account can also choose its partner itself', (await p.locator('#archoose').count()) === 1);
      if ((tag === 'port' || tag === 'land') && (await p.locator('#archoose').count())) {
        await p.click('#archoose'); await p.waitForSelector('.arbox .artl'); await shot('a1-choose');
        ok(tag + ': nothing is chosen for the player, the confirm waits', (await p.locator('.arbox .artl.on').count()) === 0 && (await p.locator('#arok').isDisabled()));
        const last = p.locator('.arbox .artl').last(), want = await last.getAttribute('data-id');
        await last.click(); await p.click('#arok'); await p.waitForSelector('#argo');
        const name = await p.evaluate(id => (DEFS.find(c => c.id === id).chainName || DEFS.find(c => c.id === id).name), want);
        ok(tag + ': the chosen character is the partner', (await p.innerText('.arhero b')).trim() === name, (await p.innerText('.arhero b')) + ' / ' + name);
      } else { await p.click('#arok'); await p.waitForSelector('#arin'); await p.click('#arin'); await p.waitForSelector('#argo'); }
      
      await p.waitForSelector('#argo'); await shot('a3-home');
      if (width >= 1366) ok(tag + ': the arena page uses the PC width', (await p.locator('.arbox').boundingBox()).width >= width * 0.55);
      await p.locator('.arbox .artl:not(.no)').first().click(); await p.waitForSelector('.dtl .arult'); await shot('a3-detail');
      ok(tag + ': card details say the ultimate', /ท่าไม้ตาย/.test(await p.innerText('.dtl')));
      await p.click('#cl'); ok(tag + ': closing details returns to the arena page', await p.locator('#argo').isVisible());
      await p.click('#ardk'); await p.waitForSelector('#arcnt');
      ok(tag + ': an existing account builds the arena deck in the war editor', /^39\/39/.test(await p.innerText('#arcnt')) && (await p.locator('#arsave').isEnabled()), await p.innerText('#arcnt'));
      await p.click('#arsave'); await p.waitForSelector('#argo');
      await p.click('#arsh'); await p.waitForSelector('.pk'); ok(tag + ': and its shop button opens the normal shop', true);
      await p.evaluate(() => { closeM(); lobby(); }); await p.click(tag === 'small' ? '.arlb' : lb); if (tag !== 'small') await p.click('.psh [data-arena]'); await p.waitForSelector('#argo');
      await p.click('#argo'); await p.waitForSelector('#app .bar'); await p.waitForSelector('#ptn', { timeout: 15000 });
      ok(tag + ': battle shows the partner', true); await p.waitForTimeout(1200); await shot('a4-battle');
      const box = await p.locator('#ptn img').boundingBox();
      ok(tag + ': partner picture is big enough to tap (64px+)', box && box.width >= 64, box && String(Math.round(box.width)));
      await p.locator('#ptn .arpic').click(); await p.waitForSelector('.dtl .arult'); await shot('a4-partner');
      ok(tag + ': tapping the partner shows its ability', /ท่าไม้ตาย/.test(await p.innerText('.dtl')));
      await p.click('#cl'); ok(tag + ': closing returns to the battle', (await p.locator('.dtl').count()) === 0 && await p.locator('#ptn').isVisible());
      ok(tag + ': partner badge on screen', box && box.x >= 0 && box.y >= 0 && box.y + box.height <= height);
      // ultimate ready: ask the page to render it as charged (the server rule itself is covered by the API tests)
      await p.evaluate(() => { G.players[0].partner.points = 5; G.active = 0; render(); }); await shot('a5-ready');
      ok(tag + ': ultimate button appears when charged', (await p.locator('#ultb').count()) === 1);
      ok(tag + ': all five charge dots are visible next to the button', await p.evaluate(() => { const b = document.querySelector('#ultb').getBoundingClientRect(); return [...document.querySelectorAll('#ptn u')].filter(u => { const r = u.getBoundingClientRect(); return r.width > 0 && !(r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom); }).length === 5; }));
      // surrender ends the game and shows the arena result
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }).then(() => pollNow()));
      await p.waitForSelector('#aragain', { timeout: 15000 }); await shot('a6-end');
      await p.evaluate(() => render()); ok(tag + ': a redraw keeps the arena result (no PvP end box)', await p.locator('#aragain').count() === 1 && !/ไม่ได้รับรางวัล/.test(await p.innerText('#md')));
      ok(tag + ': arena result screen', /แพ้/.test(await p.innerText('.arbox')));
      await p.click('#arhome'); await p.waitForSelector('#argo'); ok(tag + ': back to the arena page', true);
      await p.click('[data-back="lobby"]'); ok(tag + ': back to the lobby', (await p.locator('.arbox, #ptn').count()) === 0 && await p.locator(lb).isVisible());
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
