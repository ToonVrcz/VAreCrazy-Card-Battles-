// Local-only browser check: welcome screen -> learn games -> next stage (in-memory DB, no production).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const PORT = process.env.PORT || 8815, B = 'http://localhost:' + PORT;
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'], detached: true });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /listening|http/i.test(String(d)) && res()); srv.on('exit', rej); setTimeout(res, 20000); });
  const br = await chromium.launch();
  try {
    for (const [name, w, h] of [['port', 390, 844], ['land', 667, 375], ['wide', 1280, 720]]) {
      const ctx = await br.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.addInitScript(() => { try { localStorage.setItem('vcz_anim', 'off'); localStorage.setItem('vcz_portrait', '1') } catch (e) {} });
      await p.goto(B + '/play'); await p.waitForTimeout(800);
      await p.waitForSelector('.wel', { timeout: 15000 });
      const n = await p.locator('.wpc').count(); ok(n > 3, name + ': welcome offers every character (' + n + ')');
      ok(await p.locator('.wpk').evaluate(e => { e.scrollTop = 1e6; const l = e.lastElementChild.getBoundingClientRect(), b = e.getBoundingClientRect(); const r = l.bottom <= b.bottom + 2; e.scrollTop = 0; return r; }), name + ': the list scrolls to the last one');
      const inView = async s => { const r = await p.locator(s).boundingBox(); return !!r && r.y >= 0 && r.y + r.height <= h + 1 && r.x >= 0 && r.x + r.width <= w + 1; };
      ok(await inView('#wpl') && await inView('#gtu') && await inView('#gsk') && await p.locator('#gsk').evaluate(b => { const x = b.getBoundingClientRect(); return b.closest('.gdb').contains(document.elementFromPoint(x.x + x.width / 2, x.bottom - 3)); }), name + ': all three buttons fit the screen');
      await p.screenshot({ path: `/tmp/learn-welcome-${name}.png` });
      await p.locator('.wpc').nth(1).click(); await p.click('#wpl'); await p.waitForTimeout(1200);
      const st = () => p.evaluate(() => ({ lrn: G.lrn, hand: G.players[0].hand.map(c => c.id), types: [...new Set([...G.players[0].hand, ...G.players[0].deck, ...G.players[1].hand, ...G.players[1].deck].map(c => c.type))], lp: G.players[1].lp, el: Object.keys(G.cfg.elements).length }));
      let s = await st();
      ok(s.lrn === 1 && s.hand.includes('LALAPING-015'), name + ': game 1 starts with the chosen partner in hand');
      ok(s.types.join() === 'character' && s.lp === 40 && s.el === 0, name + ': game 1 is characters only, enemy 40 LP, no elements');
      await p.screenshot({ path: `/tmp/learn-game-${name}.png` });
      const shown = () => p.evaluate(() => ['evo', 'fuse', 'set'].map(k => { const i = document.querySelector('#ac .gb .ic-' + k); return !!i && getComputedStyle(i.parentElement).visibility !== 'hidden' }).join());
      if (name !== 'port') ok(await shown() === 'false,false,false', name + ': game 1 hides set / evolve / fuse buttons ' + await shown());
      await p.reload(); await p.waitForTimeout(1500);
      ok((await st()).lrn === 1, name + ': the learn game survives a reload');
      await p.evaluate(() => { G.winner = 0; render() }); await p.waitForTimeout(500);
      ok(/เวท/.test(await p.locator('.lrov').innerText()), name + ': result screen says spells open next');
      await p.screenshot({ path: `/tmp/learn-over-${name}.png` });
      await p.click('#rpl'); await p.waitForTimeout(1200);
      s = await st();
      ok(s.lrn === 2 && s.types.includes('spell') && !s.types.includes('trap'), name + ': play on starts game 2 with spells');
      for (let n = 3; n <= 5; n++) { await p.evaluate(() => { G.winner = 1; render() }); await p.waitForTimeout(300); await p.click('#rpl'); await p.waitForTimeout(900); }
      s = await st();
      ok(s.lrn === 5 && s.types.includes('evolution') && s.types.includes('fusion') && s.el > 0, name + ': game 5 has everything');
      if (name !== 'port') ok(await shown() === 'true,true,true', name + ': game 5 shows every button ' + await shown());
      await p.evaluate(() => { G.winner = 0; render() }); await p.waitForTimeout(300); ok(await p.locator('#rst').count() === 1, name + ': last learn result offers Story'); await p.click('#rpl'); await p.waitForTimeout(900);
      ok(await p.evaluate(() => !G.lrn), name + ': after game 5 the normal bot game is back');
      ok(errs.length === 0, name + ': no page errors ' + errs.join(';'));
      await ctx.close();
    }
    // an existing player (has played) never sees the new screen
    const p = await (await br.newContext()).newPage();
    await p.addInitScript(() => { localStorage.setItem('vcz_bg', '7') });
    await p.goto(B + '/play'); await p.waitForTimeout(2500);
    ok(await p.locator('.wel').count() === 0, 'existing player: no welcome screen');
  } catch (e) { bad++; console.log('FAIL ' + e.message.split('\n')[0]); }
  await br.close(); try { process.kill(-srv.pid) } catch (e) {} console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
})();
