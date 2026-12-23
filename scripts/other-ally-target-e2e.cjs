// Local-only: "other_ally" spell (ส่งกำลังใจ SPL-018) must offer my OTHER units, not the linked Follow You.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8854, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(); let code = 1;
  try {
    const p = await (await br.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_anim', 'off') } catch (e) {} });
    await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(1000);
    await p.evaluate(() => closeM()); await p.evaluate(() => start());
    await p.waitForFunction(() => G && G.active === 0 && G.phase === 'main' && !busy, null, { timeout: 60000 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      const me = G.players[0], fy = DEFS.find(d => d.id === 'FOLLOW-YOU-015'), ot = DEFS.find(d => d.type === 'character' && d.level === 15 && d.chain !== 'follow-you');
      const mk = c => ({ card: c, uid: 'x' + Math.random(), hp: c.hp, maxHp: c.hp, mods: [] });
      me.field[0] = Object.assign(mk(fy), {}); me.field[1] = mk(ot);
      mode = { k: 'cast', hand: 0, id: 'SPL-018', sup: 'other' }; const T = targets(); mode = null;
      mode = { k: 'cast', hand: 0, id: 'SPL-018', sup: 'ally' }; const T2 = targets(); mode = null;
      me.field[1] = Object.assign(mk(fy), { fused: [fy, ot] }); me.field[2] = mk(fy);
      mode = { k: 'cast', hand: 0, id: 'SPL-018', sup: 'other' }; const T3 = targets(); mode = null;
      me.hand[0] = DEFS.find(d => d.id === 'SPL-018'); const I = actInfo({ t: 'cast', hand: 0, target: { slot: 2 } });
      return { other: T.f0, ally: T2.f0, two: T3.f0, worn: !!I.cards, chain0: fy.chain } });
    console.log(JSON.stringify(r));
    const ok = r.other.length === 1 && r.other[0] === 1 && r.two.join() === '0,1,2' && !r.worn; console.log(ok ? 'PASS other_ally offers the other unit only' : 'FAIL'); code = ok ? 0 : 1;
  } finally { await br.close(); srv.kill() } process.exit(code);
})().catch(e => { console.error(e); process.exit(2) });
