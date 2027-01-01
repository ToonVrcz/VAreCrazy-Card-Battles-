// Local-only: compact deck view (pictures only): switch both ways, tap to add / take out, limits, hold for details, evolution deck, save, remembered choice, arena deck.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8818, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['small', 667, 375], ['port', 390, 844], ['p360', 360, 640], ['pc', 1920, 1080]]) {
      const c = await br.newContext({ viewport: { width, height }, hasTouch: tag !== 'pc' }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(tag + ': ' + e.message + (process.env.STACK ? e.stack : '')));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); }, num = async () => (await p.innerText('#dkc .kn'));
      await p.goto(BASE + '/play'); await p.waitForFunction(() => document.body.classList.contains('arenalock'));
      // the arena deck of a new player
      await p.evaluate(() => { closeM(); lobby(); pvSheet(document.querySelector('#md')); }); await p.click('.psh [data-arena]'); await p.click('#arok'); await p.waitForSelector('#arin'); if (await p.locator('#arpk').count()) await p.locator('#arpk .artl').first().click(); await p.click('#arin'); await p.click('#ardk'); await p.waitForSelector('#dvc');
      ok(tag + ': the normal view is still the first one', (await p.locator('#dkc').count()) === 0); await p.click('#dvc'); await p.waitForSelector('#dkc .kc'); await p.waitForTimeout(500); await shot('c1-arena');
      ok(tag + ': arena: 39 pictures in the deck', (await p.locator('#dkc .kd .kc').count()) === 39 && /39\/39 ✔/.test(await num()), await num());
      ok(tag + ': only owned cards are listed, none locked', await p.evaluate(() => [...document.querySelectorAll('#dkc .ko .kc')].every(e => ME.inv[e.dataset.id] > 0)));
      ok(tag + ': nothing sticks out and every control is on screen', await p.evaluate(() => [...document.querySelectorAll('#dkc .kb button, #dkc .kf > *, #dkc section')].every(e => { const r = e.getBoundingClientRect(); return r.width > 20 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1; })));
      ok(tag + ': cards are big enough to tap and both panes show rows', await p.evaluate(() => { const r = document.querySelector('#dkc .kc').getBoundingClientRect(); const rows = [...document.querySelectorAll('#dkc .kc')].every(e => { const q = e.getBoundingClientRect(); return q.height > q.width * 1.2; }); return rows && r.width >= 40 && [...document.querySelectorAll('#dkc .kg')].every(g => g.getBoundingClientRect().height >= r.height * 1.8); }), await p.evaluate(() => [...document.querySelectorAll('#dkc .kg')].map(g => Math.round(g.getBoundingClientRect().height)).join()));
      const id = await p.locator('#dkc .kd .kc').first().getAttribute('data-id'); await p.locator('#dkc .kd .kc').first().click();
      ok(tag + ': tapping a deck card takes one out', /^38\/39$/.test(await num()), await num());
      await p.locator(`#dkc .ko [data-id="${id}"]`).click(); ok(tag + ': tapping an owned card puts it back', /39\/39 ✔/.test(await num()));
      await p.locator(`#dkc .ko [data-id="${id}"]`).click(); ok(tag + ': past the limit nothing changes and it says why', /39\/39/.test(await num()) && await p.evaluate(() => { const t = [...document.querySelectorAll('.t')].pop(); return !!t && /ใส่ครบแล้ว|สูงสุด|เด็คครบ/.test(t.textContent) && +getComputedStyle(t).zIndex > 99000; }));
      const b = await p.locator('#dkc .ko .kc').first().boundingBox(); await p.mouse.move(b.x + 10, b.y + 10); await p.mouse.down(); await p.waitForTimeout(600); await p.mouse.up(); await p.waitForTimeout(150); await shot('c2-info');
      ok(tag + ': holding a card shows it and does not add it', (await p.locator('#dkc .ki .spm').count()) === 1 && /39\/39/.test(await num())); await p.click('#dkc .ki .g');
      const before = await num(); await p.locator('#dkc .kd .kc').first().click(); ok(tag + ': the first tap after reading works', (await num()) !== before); await p.click('#dkc [data-k="fill"]'); ok(tag + ': fill completes the deck', /39\/39 ✔/.test(await num()));
      // the strip at the bottom: last tapped card, + and -, big view and back
      const sid = await p.evaluate(() => [...document.querySelectorAll('#dkc .ko .kc')].map(e => e.dataset.id).find(i => (BY[i].fx || []).length)); const cell = p.locator(`#dkc .ko [data-id="${sid}"]`), cnt = async () => +(await cell.innerText()).split('/')[0];
      await cell.click(); const s0 = await cnt(); ok(tag + ': the strip names the tapped card and its ability', await p.evaluate(i => { const x = document.querySelector('#dkc .ks').textContent; return x.includes(dn(BY[i])) && x.includes(BY[i].fx[0].t); }, sid)); await shot('c5-strip');
      ok(tag + ': the strip fits on screen', await p.evaluate(() => [...document.querySelectorAll('#dkc .ks, #dkc .ks button')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.height >= 44; }) && document.querySelector('#dkc .kv span').getBoundingClientRect().width > 110));
      const n0 = await num(); await p.click('#dkc .kv'); await p.waitForTimeout(150); await shot('c6-big'); ok(tag + ': tapping the strip opens the big details', (await p.locator('#dkc .ki .spm').count()) === 1 && await p.evaluate(() => { const r = document.querySelector('#dkc .ki .g').getBoundingClientRect(); return r.bottom <= innerHeight && r.top > 0; }));
      await p.click('#dkc .ki .g'); ok(tag + ': back to the same deck and card', (await p.locator('#dkc .ki').count()) === 0 && (await num()) === n0 && (await p.locator('#dkc .kv').count()) === 1);
      if (s0) { await p.click('#dkc [data-k="sub"]'); ok(tag + ': minus takes one out', (await cnt()) === s0 - 1); await p.click('#dkc [data-k="add"]'); ok(tag + ': plus puts it back', (await cnt()) === s0 && (await num()) === n0); }
      await p.selectOption('#dkc [data-s="t"]', 'trap'); ok(tag + ': the type filter works', await p.evaluate(() => { const a = [...document.querySelectorAll('#dkc .ko .kc')]; return a.length > 0 && a.every(e => BY[e.dataset.id].type === 'trap'); }));
      await p.click('#dkc [data-k="v"]'); ok(tag + ': back to the normal view with the same deck', (await p.locator('#dkc').count()) === 0 && /^39\/39/.test(await p.innerText('#arcnt')));
      await p.click('#dvc'); await p.click('#dkc [data-k="save"]'); await p.waitForSelector('#argo'); ok(tag + ': saving closes the view', (await p.locator('#dkc').count()) === 0);
      await p.click('#ardk'); await p.waitForSelector('#dkc'); ok(tag + ': the choice is remembered', true); await p.click('#dkc [data-k="x"]'); await p.waitForSelector('#argo'); ok(tag + ': closing leaves nothing behind', (await p.locator('#dkc').count()) === 0);
      // the war deck of an old account that owns everything, with the evolution deck open
      await p.evaluate(() => { document.body.classList.remove('arenalock'); ME.freeBase = true; ME.warReady = true; DEFS.forEach(d => { ME.inv[d.id] = d.level > 15 ? 1 : 2; }); closeM(); deckEditor({ id: null, name: 'x', cards: [], evo: null }); }); await p.waitForSelector('#dkc');
      ok(tag + ': an empty war deck says what to do', /ยังไม่มีการ์ด/.test(await p.innerText('#dkc .kd'))); await p.click('#dkc [data-k="fill"]'); await p.waitForTimeout(700); await shot('c3-war'); ok(tag + ': war: 40 cards', /40\/40 ✔/.test(await num()), await num());
      ok(tag + ': war: the evolution deck is offered', (await p.locator('#dkc [data-k="tab"]').count()) === 1); await p.click('#dkc [data-k="tab"]'); await p.waitForTimeout(400); await shot('c4-evo');
      ok(tag + ': evolution deck starts automatic', /อัตโนมัติ/.test(await p.innerText('#dkc [data-k="fill"]')) && (await p.locator('#dkc .kd .kc').count()) > 0);
      await p.click('#dkc [data-k="fill"]'); const e0 = await p.locator('#dkc .kd .kc').count(); if (e0) await p.locator('#dkc .kd .kc').first().click(); else await p.locator('#dkc .ko .kc').first().click();
      ok(tag + ': choosing by hand changes it', (await p.locator('#dkc .kd .kc').count()) !== e0, e0 + ' -> ' + await p.locator('#dkc .kd .kc').count()); await p.click('#dkc [data-k="tab"]'); ok(tag + ': the main deck is untouched', /40\/40 ✔/.test(await num()));
      await p.click('#dkc [data-k="clr"]'); await p.waitForSelector('#ask'); ok(tag + ': clearing asks first, on top of the view', await p.evaluate(() => { const r = document.querySelector('#ask button').getBoundingClientRect(); return !!document.elementFromPoint(r.left + 5, r.top + 5).closest('#ask'); }));
      await p.locator('#ask button').last().click(); await p.waitForTimeout(200); const a1 = await num(); if (/^40/.test(a1)) { await p.click('#dkc [data-k="clr"]'); await p.locator('#ask button').first().click(); await p.waitForTimeout(200); } ok(tag + ': yes empties it, no keeps it', /^0\/40/.test(await num()), a1 + ' -> ' + await num());
      await p.evaluate(() => closeM()); await p.waitForTimeout(100); ok(tag + ': leaving the editor any other way removes the view', (await p.locator('#dkc').count()) === 0);
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
