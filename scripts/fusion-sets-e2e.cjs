// Local-only: Collection > Fusion shows every pair once, with the Fusion card made for that pair (owner 2026-12-30: all pairs showed the general card).
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8831, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS, out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const P = (a, b, atk, def = 0) => [{ a, b, hp: 20, atk, def }, { a: b, b: a, hp: 20, atk, def }];
const pairs = [{ a: '1goku', b: 'lalaping', hp: 20, atk: 10, def: 0 }, { a: 'lalaping', b: '1goku', hp: 20, atk: 7, def: 0 }, { a: 'asuna', b: 'follow-you', hp: 20, atk: 5, def: 0 },
  ...P('copter', 'follow-you', 5), ...P('wolf-cub', 'moonfang', 5, 2), ...P('alpha-mother', 'alpha-hound', 5), ...P('forest-seeker', 'relic-keeper', 7), ...P('lalaping', 'crystal-warden', 7), ...P('mist-walker', 'lost-soul', 5, 2), ...P('choir-sister', 'lantern-child', 7), ...P('forge-apprentice', 'feast-knight', 5)];
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['port', 390, 844], ['land', 844, 390], ['pc', 1366, 768]]) {
      const c = await br.newContext({ viewport: { width, height } }); await c.addInitScript(() => { for (const k of ['vcz_portrait', 'vcz_guide', 'vcz_tut']) localStorage.setItem(k, '1'); });
      const p = await c.newPage(); p.on('pageerror', e => errs.push(tag + ': ' + e.message)); await p.route('**/api/play/fusion-pairs', r => r.fulfill({ json: { pairs } }));
      await p.goto(BASE + '/play'); await p.waitForFunction(n => ME.ok && PAIRS.length === n, pairs.length, { timeout: 60000 });
      await p.evaluate(() => colSet('fus')); await p.waitForSelector('.cgrid [data-cd]');
      const L = await p.evaluate(() => comboSets('fus').filter(x => x.ids.length <= 3).map(x => ({ n: x.n, d: x.d, ch: x.ids.slice(0, 2).map(i => BY[i].chain), f: x.ids[2] })));
      ok(tag + ': each pair once', L.length === 10 && new Set(L.map(x => x.ch.slice().sort().join())).size === 10, String(L.length));
      const want = await p.evaluate(() => Object.entries(TFUS).map(([id, ch]) => [id, ch, !!BY[id]])); for (const [id, ch, out1] of want) { const x = L.find(y => ch.every(k => y.ch.includes(k))); ok(`${tag}: ${x && x.n} ${out1 ? 'uses its own card' : 'own card not released yet: the general one'}`, x && x.f === (out1 ? id : 'FUS-001'), x && x.f + ' ' + x.d); }
      for (const n of ['1goku', 'asuna']) { const x = L.find(y => y.ch.includes(n)); ok(`${tag}: ${x.n} has no own card: the general one`, x.f === 'FUS-001', x.d); }
      ok(tag + ': the higher bonus is shown when both directions differ', /ATK \+10 /.test(L.find(y => y.ch.includes('1goku')).d));
      // the shown bonus is what the engine really gives
      ok(tag + ': the shown bonus equals the real fused unit', await p.evaluate(() => comboSets('fus').filter(x => x.ids.length === 3).every(x => { const [a, b, f] = x.ids.map(i => ({ ...BY[i] })), g = E.createGame([Array(20).fill(a), Array(20).fill(a)], 1, 0, { fusionPairs: PAIRS }); g.players[0].hand = [f, a, b]; const t = E.THEMED_FUSION[f.id], top = t ? E.FUSION_TOP[f.id] : a.chain, A = a.chain === top ? a : b, B = A === a ? b : a, h = E.act(g, { t: 'fuse', fusion: 0, top: 1, bottom: 2, slot: 0 }), u = h.players[0].field[0], pct = t ? t.bottomPct : g.fusion.bottomPct, m = x.d.match(/HP \+(\d+) · ATK \+(\d+) · DEF \+(\d+)/).slice(1).map(Number); return u.maxHp === A.hp + Math.floor(B.hp * pct / 100) + m[0] && u.atk === A.atk + Math.floor(B.atk * pct / 100) + m[1]; })));
      ok(tag + ': every fusion picture loads', await p.evaluate(async () => (await Promise.all(Object.keys(TFUS).filter(i => BY[i]).map(i => fetch(BY[i].img).then(r => r.ok)))).every(Boolean)));
      await p.evaluate(() => { const e = [...document.querySelectorAll('.cgrid b')].find(b => /Alpha/.test(b.textContent)); e.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(700); if (SHOTS) await p.screenshot({ path: `${SHOTS}/fus-${tag}.png` });
      await c.close();
    }
    ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('CRASH', e.message.slice(0, 600)); out.push(false); } finally { await br.close(); try { process.kill(-srv.pid); } catch (e) {} }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
