// Partner and ultimate in the main bot game (owner 2026-12-30). Local only, in-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = +(process.env.PORT || 8848), res = [], SHOTS = process.env.SHOTS;
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const server = async (port, env) => { const s = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, ...env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'ignore'], detached: true }); await new Promise((r, j) => { s.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); }); return s; };
(async () => {
  const on = await server(PORT, { E2E_ARENA: '1' }), off = await server(PORT + 1, { E2E_ARENA: '' });   // accounts on the first are from before the arena: they have cards and may play bots
  const br = await chromium.launch(), errs = [];
  const open = async (port, w, h) => {
    const c = await br.newContext({ viewport: { width: w, height: h } }); await c.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(`http://127.0.0.1:${port}/play${port === PORT ? '?arena=1' : ''}`); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined' && ME.ok, null, { timeout: 20000 }); await p.waitForTimeout(2000);
    return p;
  };
  const myTurn = async p => { for (let t = 0; t < 12; t++) { await p.evaluate(() => { closeM(); start(); }); await p.waitForTimeout(2500); if (await p.evaluate(() => G.active === 0 && !busy)) break; } };
  try {
    for (const [tag, w, h] of [['land', 844, 390], ['port', 390, 844]]) {
      const p = await open(PORT, w, h); await myTurn(p);
      ok(tag + ': both sides of a bot game have a partner', await p.evaluate(() => !!G.players[0].partner && !!G.players[1].partner));
      ok(tag + ': the partner badge and its ultimate button are shown', (await p.locator('#ptn #ultb').count()) === 1);
      await p.evaluate(() => { const me = G.players[0]; me.partner.points = 5; me.partner.effect = { trigger: 'on_summon', target: 'self', kind: 'draw', amount: 3, limit: 'none', text: 'จั่ว 3 ใบ' }; G.phase = 'main'; render(); });
      await p.waitForTimeout(500); if (SHOTS) await p.screenshot({ path: `${SHOTS}/partner-${tag}.png` });
      const before = await p.evaluate(() => G.players[0].hand.length);
      await p.click('#ultb', { force: true, timeout: 4000 }).catch(() => {}); await p.waitForTimeout(800);
      ok(tag + ': pressing it uses the ultimate', await p.evaluate(n => G.players[0].partner.used && G.players[0].hand.length === n + 3, before));
      await p.evaluate(async () => { await startExam(1); }); await p.waitForTimeout(500);
      ok(tag + ': an exam lesson has no partner', await p.evaluate(() => !G.players[0].partner && !G.players[1].partner));
      await p.context().close();
    }
    const q = await open(PORT + 1, 844, 390); await myTurn(q);
    ok('arena switched off: no partner, no badge', (await q.evaluate(() => !G.players[0].partner && !G.players[1].partner)) && (await q.locator('#ptn').count()) === 0);
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); for (const s of [on, off]) try { process.kill(-s.pid); } catch (e) {} }
  console.log(res.filter(Boolean).length + '/' + res.length); process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
