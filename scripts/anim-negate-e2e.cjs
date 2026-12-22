// Local-only: attack_cancelled / evolve_cancelled / protect / trap_negated get their own effects and clean up. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8847, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_anim', 'full') } catch (e) {} });
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => closeM());
    let r = 'illegal'; for (let t = 0; t < 8 && r !== 'ok'; t++) { for (let q = 0; q < 8; q++) { await p.evaluate(() => start()); await p.waitForTimeout(700); if (await p.evaluate(() => G.active === 0)) break }
      r = await p.evaluate(() => { const i = G.players[0].hand.findIndex(c => c.type === 'character' && c.level === 15); if (i < 0) return 'nochar'; try { return go0({ t: 'summon', hand: i, slot: 0 }) === true ? 'ok' : 'illegal' } catch (e) { return 'err ' + e } }) }
    ok('setup: unit on field', r === 'ok', r);
    await p.waitForTimeout(1500);
    const out = await p.evaluate(async () => { await new Promise(r => { const t = setInterval(() => { if (window.VGFX) { clearInterval(t); r() } }, 100) }); const u = G.players[0].field.find(Boolean), o = {};
      for (const [t, want] of [['attack_cancelled', 'negate'], ['evolve_cancelled', 'negate'], ['protect', 'shield'], ['trap_negated', 'negate']]) { const h = gfxRun({ t, p: 0, card: u.card.name }); const f = [...document.querySelectorAll('.vg-fx')].map(x => x.dataset.fx); o[t] = { h, f, want }; await new Promise(r => setTimeout(r, 1300)) }
      o.left = document.querySelectorAll('.vg-fx').length; return o });
    console.log(JSON.stringify(out));
    for (const t of ['attack_cancelled', 'evolve_cancelled', 'protect', 'trap_negated']) ok(t + ' shows ' + out[t].want, out[t].h && out[t].f.includes(out[t].want));
    ok('no leftover overlays', out.left === 0);
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
