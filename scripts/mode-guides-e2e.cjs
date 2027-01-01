// Local-only (player review 2026-12-29): a "?" on every mode, the arena guide before the first fight, the ultimate button from turn 1, owned / in-deck counts in the deck editor.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8817, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['small', 667, 375], ['port', 390, 844], ['p360', 360, 640], ['pc', 1920, 1080]]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
      const fits = () => p.evaluate(() => { const b = document.querySelector('#mgd>div').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && [...document.querySelectorAll('#mgd .gdf button')].every(x => x.getBoundingClientRect().bottom <= innerHeight); });
      await p.goto(BASE + '/play'); await p.waitForFunction(() => document.body.classList.contains('arenalock'));
      const sheet = () => p.evaluate(() => { document.body.classList.add('storyon'); closeM(); lobby(); pvSheet(document.querySelector('#md')); });
      await sheet(); await p.waitForSelector('.psh .mq'); await p.waitForTimeout(500); await shot('g0-sheet');
      const n = await p.locator('.psh .mq:visible').count(); ok(tag + ': all six modes have a ? of their own', n === 6, String(n));
      ok(tag + ': the ? is on the screen and covers no mode title', await p.evaluate(() => [...document.querySelectorAll('.psh .mqw')].every(w => { const q = w.querySelector('.mq').getBoundingClientRect(), b = document.createRange(); b.selectNodeContents(w.querySelector('.pvbig b')); const r = b.getBoundingClientRect(); return q.right <= innerWidth && q.top >= 0 && (q.bottom <= r.top || q.left >= r.right || q.top >= r.bottom); })));
      for (const k of ['ar', 'ex', 'st', 'pvp', 'bot', 'dk']) {
        await p.locator(`[data-mq="${k}"]`).click(); await p.waitForSelector('#mgd'); const t = await p.innerText('#mgd'); if (k === 'ar' || k === 'pvp') await shot('g1-' + k);
        if (!(/เล่นทำไม/.test(t) && /เล่นยังไง/.test(t) && await fits())) ok(tag + ': help ' + k, false, t.slice(0, 80));
        await p.click('#mgd .gdf .g'); if (await p.locator('#mgd').count() || !(await p.locator('.psh').count())) ok(tag + ': closing help ' + k + ' returns to the modes', false);
      }
      ok(tag + ': every mode explains why and how, even while locked', true);
      await p.click('.psh [data-arena]'); await p.click('#arok'); await p.waitForSelector('#arin'); if (await p.locator('#arpk').count()) await p.locator('#arpk .artl').first().click(); await p.click('#arin'); await p.waitForSelector('#argo'); await shot('g2-home');
      ok(tag + ': the arena page has a ?', await p.locator('.arhd [data-argd]').isVisible());
      // deck counts
      await p.click('#ardk'); await p.waitForSelector('#dl .dco'); await p.waitForTimeout(400); await shot('g3-deck'); await p.evaluate(() => document.querySelector('#dl .dcg .dco').scrollIntoView({ block: 'center' })); await shot('g3-count');
      const lines = await p.evaluate(() => [...document.querySelectorAll('#dl .dcg:not(.lk)')].map(e => [e.dataset.id, e.querySelector('.dco').textContent, ME.inv[e.dataset.id] || 0, +e.querySelector('[data-n]').textContent]));
      ok(tag + ': each owned card says in deck / owned of 3', lines.length > 5 && lines.every(([, t, own, n]) => { const m = /^ในเด็ค (\d) · มี (\d)\/3/.exec(t); return m && +m[1] === n && +m[2] >= 1 && +m[2] <= Math.min(3, own); }), JSON.stringify(lines[0]));
      ok(tag + ': the count fits inside its tile', await p.evaluate(() => [...document.querySelectorAll('#dl .dco')].every(e => { const a = e.getBoundingClientRect(), b = e.closest('.dcg').getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; })));
      const one = p.locator('#dl .dcg:not(.lk)').first(), id = await one.getAttribute('data-id'), txt = () => one.locator('.dco').innerText(), before = await txt();
      await one.locator('[data-m]').click(); const less = await txt(); ok(tag + ': the count follows − at once', less !== before, before + ' -> ' + less);
      for (let i = 0; i < 4; i++) await one.locator('[data-p]').click();
      ok(tag + ': pressing + past what is owned says why', await p.evaluate(() => [...document.querySelectorAll('.t')].some(t => /ใส่ครบแล้ว|สูงสุด 3 ใบ|เด็คครบ/.test(t.textContent))));
      ok(tag + ': the partner is marked, not called missing', await p.evaluate(() => { const l = [...document.querySelectorAll('#dl .dcg .lkb')].filter(e => /คู่หู/.test(e.textContent)).length, q = [...document.querySelectorAll('#dl .dco')].filter(e => /\+คู่หู/.test(e.textContent)).length; return l + q > 0; }));
      await p.click('#dcl'); await p.waitForSelector('#argo');
      // the guide before the first fight
      await p.click('#argo'); await p.waitForSelector('#mgd'); ok(tag + ': the first fight opens the guide', !(await p.locator('#ptn').count())); let f = await fits(); await shot('g4-1');
      await p.click('#mgd .gdf .g'); f = f && await fits(); await shot('g4-2'); await p.click('#mgd .gdf .g'); f = f && await fits(); await shot('g4-3');
      ok(tag + ': three pages fit the screen, the last one is the partner', f && /คู่หู/.test(await p.innerText('#mgd h3')) && /เริ่มสู้/.test(await p.innerText('#mgd .gdf .g')));
      await p.click('#mgd .gdf .g'); await p.waitForSelector('#ptn'); ok(tag + ': it leads into the fight', (await p.locator('#mgd').count()) === 0);
      await p.evaluate(() => { G.active = 0; G.pending = null; G.players[0].partner.points = 2; render(); }); await p.waitForTimeout(300); await shot('g5-off');
      ok(tag + ': the ultimate button is there from the start, grey, with its charge', /2\/5/.test(await p.innerText('#ultb')) && await p.evaluate(() => document.querySelector('#ultb').classList.contains('off')));
      const cov = await p.evaluate(() => { const g = document.querySelector('#ultb').getBoundingClientRect(), hit = new Set(); let n = 0; for (let x = g.left + 3; x < g.right - 2; x += 4) for (let y = g.top + 3; y < g.bottom - 2; y += 4) { const e = document.elementsFromPoint(x, y).find(e => !e.closest('#ptn') && (e.matches('#app button') || e.closest('.c'))); if (e) { n++; hit.add(e.className); } } return { n, hit: [...hit].join() }; });
      ok(tag + ': the button covers no card, slot or other button', cov.n <= 6, JSON.stringify(cov));
      await p.locator('#ultb').click(); ok(tag + ': tapping it early says how to charge', await p.evaluate(() => [...document.querySelectorAll('.t')].some(t => /ต้องมี 5 แต้ม/.test(t.textContent))));
      await p.evaluate(() => { G.active = 0; G.pending = null; G.players[0].partner.points = 5; render(); }); await p.waitForTimeout(300); await shot('g6-ready');
      ok(tag + ': when charged it lights up and says so once', /พร้อมแล้ว/.test(await p.innerText('#ultt')) && await p.evaluate(() => !document.querySelector('#ultb').classList.contains('off')));
      ok(tag + ': the bubble is inside the screen', await p.evaluate(() => { const r = document.querySelector('#ultt').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }).then(() => pollNow())); await p.waitForSelector('#arhome'); ok(tag + ': the bubble goes away with the fight', (await p.locator('#ultt').count()) === 0);
      await p.click('#arhome'); await p.waitForSelector('#argo'); await p.click('#argo'); await p.waitForSelector('#ptn'); ok(tag + ': the second fight starts without the guide', (await p.locator('#mgd').count()) === 0);
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }).then(() => pollNow())); await p.waitForSelector('#arhome');
      // the war deck editor
      await p.evaluate(() => { stopPoll && 0; clearRoom(); closeM(); G = null; document.body.classList.remove('ingame', 'arenalock'); ME.warReady = true; deckEditor({ id: null, name: 'x', cards: [], evo: null }); }).catch(async () => { await p.evaluate(() => { clearRoom(); closeM(); document.body.classList.remove('arenalock'); deckEditor({ id: null, name: 'x', cards: [], evo: null }); }); });
      await p.waitForSelector('#dl .dco'); await p.waitForTimeout(300); await shot('g7-war');
      ok(tag + ': the war deck editor shows the same counts', await p.evaluate(() => [...document.querySelectorAll('#dl .dcg:not(.lk)')].every(e => /ในเด็ค 0 · มี [123]\/3/.test(e.querySelector('.dco').textContent))));
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
