// Local-only: card motion (draw flight, summon slide, destroy to graveyard). Counts ghost overlays; final DOM must be intact. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8832, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [w, h] of [[844, 390], [390, 844]]) for (const lv of ['full', 'reduced', 'off']) {
      const ctx = await br.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(l => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_anim', l) } catch (e) {} }, lv);
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => closeM()); for (let t = 0; t < 8; t++) { await p.evaluate(() => start()); await p.waitForTimeout(900); if (await p.evaluate(() => G.active === 0)) break }
      // summon: put a Lv15 character from the starter hand on the field via the engine, then render
      const before = await p.evaluate(() => G.players[0].hand.length);
      const r = await p.evaluate(() => { const g = G; const i = g.players[0].hand.findIndex(c => c.type === 'character' && c.level === 15); if (i < 0) return 'nochar'; try { return go0({ t: 'summon', hand: i, slot: 0 }) === true ? 'ok' : 'illegal' } catch (e) { return 'err ' + e } });
      await p.waitForTimeout(50);
      const mid = await p.evaluate(() => [document.querySelectorAll('body > div[aria-hidden="true"][style*="z-index: 60"]').length, document.querySelectorAll('.pln .c[data-uid]').length, [...document.querySelectorAll('.pln .c[data-uid]')].filter(e => e.style.visibility === 'hidden').length]);
      await p.waitForTimeout(900);
      const end = await p.evaluate(() => [document.querySelectorAll('body > div[aria-hidden="true"][style*="z-index: 60"]').length, [...document.querySelectorAll('.pln .c[data-uid]')].filter(e => e.style.visibility === 'hidden').length]);
      console.log(`${w} ${lv}: summon=${r} hand ${before} mid(ghosts,units,hidden)=${mid} end(ghosts,hidden)=${end}`);
      ok(`${w} ${lv}: no leftover ghost or hidden card after the move`, end[0] === 0 && end[1] === 0);
      if (r === 'ok') ok(`${w} ${lv}: ghost only when animations are on`, lv === 'off' ? mid[0] === 0 : mid[0] >= 1, 'ghosts=' + mid[0]);
      // destroy: after the summon settled, move that unit to the graveyard in state and re-render
      if (r === 'ok') {
        await p.waitForTimeout(600);
        const d = await p.evaluate(() => { const pl = G.players[0], i = pl.field.findIndex(Boolean); if (i < 0) return 'nounit'; const u = pl.field[i]; pl.field[i] = null; pl.grave.push(u.card); render(); return 'ok' });
        await p.waitForTimeout(60);
        const dm = await p.evaluate(() => document.querySelectorAll('body > div[aria-hidden="true"][style*="z-index: 60"]').length);
        await p.waitForTimeout(1200);
        const de = await p.evaluate(() => document.querySelectorAll('body > div[aria-hidden="true"][style*="z-index: 60"]').length);
        console.log(`${w} ${lv}: destroy=${d} ghosts mid=${dm} end=${de}`);
        ok(`${w} ${lv}: destroy ghost gone at end`, de === 0);
        if (d === 'ok') ok(`${w} ${lv}: destroy ghost only when animations are on`, lv === 'off' ? dm === 0 : dm >= 1, 'ghosts=' + dm);
      }
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
