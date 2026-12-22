// Local-only: number tween (unit HP, LP) + LP bar slide; final DOM must show true values. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8844, BASE = `http://127.0.0.1:${PORT}`; const res = [];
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
      let r = 'illegal'; for (let t = 0; t < 8 && r !== 'ok'; t++) { if (t) { for (let q = 0; q < 8; q++) { await p.evaluate(() => start()); await p.waitForTimeout(700); if (await p.evaluate(() => G.active === 0)) break } }
      r = await p.evaluate(() => { const i = G.players[0].hand.findIndex(c => c.type === 'character' && c.level === 15); if (i < 0) return 'nochar'; try { return go0({ t: 'summon', hand: i, slot: 0 }) === true ? 'ok' : 'illegal' } catch (e) { return 'err ' + e } }) }
      if (r !== 'ok') { console.log(lv, 'skip', r); await ctx.close(); continue }
      await p.waitForTimeout(1200);
      const out = await p.evaluate(async () => {
        const u = G.players[0].field.find(Boolean), uid = u.uid, hp0 = u.hp, lp0 = G.players[0].lp;
        u.hp = Math.max(1, hp0 - 40); G.players[0].lp = lp0 - 30; render();
        const sel = () => { const el = document.querySelector('.pln .c[data-uid="' + uid + '"] .st b'); return el ? parseInt(el.lastChild.nodeValue, 10) : null };
        const lpv = () => { const el = document.querySelector('.lp[data-p="0"]'); return el ? (/LP\s+(\d+)/.exec(el.textContent) || [])[1] : null };
        await new Promise(r => setTimeout(r, 120)); const mid = [sel(), +lpv()];
        await new Promise(r => setTimeout(r, 900)); const end = [sel(), +lpv()];
        return { hp0, lp0, hpNew: u.hp, lpNew: G.players[0].lp, mid, end };
      });
      console.log(lv, JSON.stringify(out));
      ok(lv + ': final values are the true values', out.end[0] === out.hpNew && out.end[1] === out.lpNew);
      if (lv === 'full') ok('full: mid-tween value is between old and new', out.mid[0] > out.hpNew && out.mid[0] <= out.hp0 && out.mid[1] > out.lpNew && out.mid[1] <= out.lp0, JSON.stringify(out.mid));
      else ok(lv + ': no tween (shows new value at once)', out.mid[0] === out.hpNew && out.mid[1] === out.lpNew);
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
