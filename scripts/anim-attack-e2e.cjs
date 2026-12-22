// Local-only: attacker marker + lunge on attack events; no leftover classes. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8843, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const lv of ['full', 'reduced', 'off']) {
      const ctx = await br.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(l => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_anim', l) } catch (e) {} }, lv);
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
      await p.evaluate(() => closeM()); for (let t = 0; t < 8; t++) { await p.evaluate(() => start()); await p.waitForTimeout(900); if (await p.evaluate(() => G.active === 0)) break }
      const r = await p.evaluate(() => { const i = G.players[0].hand.findIndex(c => c.type === 'character' && c.level === 15); if (i < 0) return 'nochar'; try { return go0({ t: 'summon', hand: i, slot: 0 }) === true ? 'ok' : 'illegal' } catch (e) { return 'err ' + e } });
      if (r !== 'ok') { console.log(lv, 'skip', r); await ctx.close(); continue }
      await p.waitForTimeout(1500);
      const out = await p.evaluate(async () => { await new Promise(r => { const t = setInterval(() => { if (window.VGFX) { clearInterval(t); r() } }, 100) }); const u = G.players[0].field.find(Boolean); const h = gfxRun({ t: 'attack', p: 0, card: u.card.name, cid: u.card.id, to: null }); const el = document.querySelector('[data-uid="' + u.uid + '"]'); const mid = el ? [el.classList.contains('vg-atkmark'), el.classList.contains('vg-lunge')] : null; await new Promise(r => setTimeout(r, 1000)); return { h, mid, end: [el.classList.contains('vg-atkmark'), el.classList.contains('vg-lunge')] } });
      console.log(lv, JSON.stringify(out));
      if (lv === 'off') ok('off: handled flag irrelevant, no leftover', !out.end[0] && !out.end[1]);
      else { ok(lv + ': attacker marked', out.h && out.mid && out.mid[0]); ok(lv + ': lunge only in full', out.mid && out.mid[1] === (lv === 'full')); ok(lv + ': no leftover classes', !out.end[0] && !out.end[1]) }
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
