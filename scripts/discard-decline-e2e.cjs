// Local-only: WENDYWENDIE's "discard 1 to draw" prompt must accept "ไม่ทิ้ง" (and still allow discarding). In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8854, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_anim', 'off') } catch (e) {} });
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => closeM()); await p.evaluate(() => start());
    await p.waitForFunction(() => G && G.active === 0 && G.phase === 'main' && !busy, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const setup = () => p.evaluate(() => {
      closeM(); const me = G.players[0], en = G.players[1], card = DEFS.find(c => c.id === 'WENDYWENDIE-015');
      G.pending = undefined; G.turn = 3; G.active = 0; G.phase = 'main'; me.summoned = false; me.field.fill(null); en.field.fill(null); en.back.fill(null);
      me.hand.unshift(structuredClone(card)); go({ t: 'summon', hand: 0, slot: 0 }, true);
      G.players[0].field[0].summonedTurn = 0; G.phase = 'battle'; render(); go({ t: 'attack', from: 0, to: 'player' }, true);
    });
    const state = () => p.evaluate(() => ({ pending: !!G.pending, hand: G.players[0].hand.length, grave: G.players[0].grave.length, lp: G.players[1].lp, prompt: !!document.querySelector('#md .resp') }));
    await setup(); await p.waitForTimeout(800);
    const a = await state();
    ok('discard prompt appears', a.pending && a.prompt, JSON.stringify(a));
    await p.click('#md .resp button[data-r="-1"]'); await p.waitForTimeout(1500);
    const b = await state();
    ok('"ไม่ทิ้ง" closes the prompt and the attack goes through', !b.pending && !b.prompt && b.lp < a.lp, JSON.stringify(b));
    ok('nothing was discarded', b.hand === a.hand && b.grave === a.grave, JSON.stringify([a, b]));
    await p.evaluate(() => closeM()); await setup(); await p.waitForTimeout(800);
    const c = await state();
    await p.click('#md .resp button[data-r="0"]'); await p.waitForTimeout(1500);
    const d = await state();
    ok('choosing a card still discards it and draws', !d.pending && d.grave === c.grave + 1 && d.hand === c.hand, JSON.stringify([c, d]));
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
