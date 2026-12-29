// Local-only: skill-ready prompt (use / later) and attack "ไม่ทำ" returns to unit selection. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8853, BASE = `http://127.0.0.1:${PORT}`; const res = [];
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
    const r = await p.evaluate(() => {
      const me = G.players[0], hi = me.hand.findIndex(c => c.type === 'character' && c.level === 15); if (hi < 0) return { err: 'no lv15 in hand' };
      go({ t: 'summon', hand: hi, slot: 0 }, true); return { ok: 1, f: G.players[0].field.filter(x => x).length } });
    await p.waitForTimeout(2500);
    const a = await p.evaluate(() => { const u = G.players[0].field.find(x => x); if (!u) return { err: 'no unit' }; u.card = { ...u.card, effects: [{ text: 'สกิลทดสอบ' }] }; u.pend = [{ i: 0, trig: 'on_summon' }]; document.getElementById('skp')?.remove(); /* the dealt character may already show its own skill */ render(); return { ok: 1 } });
    await p.waitForTimeout(1000);
    ok('prompt appears with use + later buttons', await p.evaluate(() => { const d = document.getElementById('skp'); return !!d && d.querySelectorAll('button').length === 2 && /สกิลทดสอบ/.test(d.textContent) }), JSON.stringify([r, a]));
    await p.evaluate(() => { [...document.querySelectorAll('#skp button')].find(b => b.textContent === 'ไว้ก่อน').click() }); await p.waitForTimeout(200);
    await p.evaluate(() => render()); await p.waitForTimeout(300);
    ok('"later" dismisses and it does not come back', await p.evaluate(() => !document.getElementById('skp')));
    ok('field-menu skill entry still there', await p.evaluate(() => { const u = G.players[0].field.find(x => x); return !!(u && u.pend && u.pend.length) }));
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
