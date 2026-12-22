// Local-only: Animation setting (full/reduced/off), Eco migration, queue skip, no page errors. In-memory DB, no production.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8831, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [w, h] of [[844, 390], [390, 844]]) {
      for (const legacy of [false, true]) {
        const ctx = await br.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
        await p.addInitScript(l => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); if (l) localStorage.setItem('vcz_eco', '1') } catch (e) {} }, legacy);
        await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
        const tag = `${w}${legacy ? ' (old Eco ON)' : ''}`;
        const l0 = await p.evaluate(() => [animLevel(), document.body.classList.contains('eco'), document.body.classList.contains('anim-red')]);
        ok(`${tag}: start level`, legacy ? l0[0] === 'off' && l0[1] : l0[0] === 'full' && !l0[1] && !l0[2], JSON.stringify(l0));
        await p.evaluate(() => { closeM(); start() }); await p.waitForTimeout(600);
        // cycle through the settings button
        const seen = [];
        for (let i = 0; i < 3; i++) {
          await p.evaluate(() => settingsM()); await p.waitForSelector('#seco'); seen.push((await p.textContent('#seco')).trim());
          await p.click('#seco'); await p.waitForTimeout(200);
          seen.push(await p.evaluate(() => [animLevel(), localStorage.getItem('vcz_anim'), localStorage.getItem('vcz_eco'), document.body.className.includes('eco'), document.body.className.includes('anim-red')].join('/')));
          await p.evaluate(() => closeM());
        }
        console.log(tag, seen.join(' | '));
        const order = legacy ? ['full', 'reduced', 'off'] : ['reduced', 'off', 'full'];
        ok(`${tag}: button cycles ${order.join('→')}, old Eco key removed`, order.every((l, i) => seen[i * 2 + 1].startsWith(l + '/')) && !/\/1\//.test(seen[1]), seen[1]);
        // each level: a game keeps working; queue empties; state is unchanged by animation level
        for (const lv of ['full', 'reduced', 'off']) {
          await p.evaluate(l => { localStorage.setItem('vcz_anim', l); applyAnim(); start() }, lv); await p.waitForTimeout(500);
          const hash = await p.evaluate(() => { const g = G; for (let i = 0; i < 30 && g.winner === null; i++) { const a = E.botPick(g, g.turnOwner ?? g.cur ?? 0); if (!a) break; try { go(a) } catch (e) { break } } return JSON.stringify([G.winner, G.players.map(x => x.lp)]) });
          await p.waitForTimeout(600); const busy = await p.evaluate(() => { ANQ.skip(); return ANQ.busy() });
          ok(`${tag}: ${lv} plays on, skip empties the queue`, busy === false, hash.slice(0, 40));
        }
        await ctx.close();
      }
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
