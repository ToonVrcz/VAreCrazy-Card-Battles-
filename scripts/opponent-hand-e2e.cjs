// Local-only: opponent hand shows one card back per card on PC and portrait, none on a landscape phone. In-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8898, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('node', ['--import', 'tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 100000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [name, vp, pt, shown] of [['pc', { width: 1920, height: 1080 }, 0, true], ['mac', { width: 1536, height: 774 }, 0, true], ['portrait', { width: 390, height: 844 }, 1, true], ['small', { width: 360, height: 640 }, 1, true], ['phone-land', { width: 844, height: 390 }, 0, false]]) {
      const ctx = await br.newContext({ viewport: vp }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(p0 => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); if (p0) localStorage.setItem('vcz_portrait', '1') } catch (e) {} }, pt);
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && ME.ok, null, { timeout: 30000 }); await p.waitForTimeout(800);
      await p.evaluate(() => { closeM(); start() }); await p.waitForTimeout(6000);
      await p.evaluate(() => { document.querySelectorAll('.bpx').forEach(b => b.click()) });
      const look = () => p.evaluate(() => { const a = [...document.querySelectorAll('.ohand img')], v = a.filter(e => e.getBoundingClientRect().width > 0), R = s => document.querySelector(s).getBoundingClientRect();
        const rs = v.map(e => e.getBoundingClientRect()), top = Math.min(...rs.map(r => r.top)), bot = Math.max(...rs.map(r => r.bottom)), slot = R('.pers .row.b .c'), bar = R('.bar.ho'), h = document.querySelector('.hint');
        return { n: G.players[1].hand.length, all: a.length, vis: v.length, w: rs[0] && Math.round(v[0].offsetWidth * document.querySelector('.pers').getBoundingClientRect().width / document.querySelector('.pers').offsetWidth), slot: Math.round(slot.width), top: Math.round(top), bot: Math.round(bot), slotTop: Math.round(slot.top), barBot: Math.round(document.body.classList.contains('pc') ? (() => { const a = document.querySelector('#app').getBoundingClientRect(); return a.top + 117 * a.width / document.querySelector('#app').offsetWidth })() : bar.bottom) } });
      let o = await look();
      if (!shown) ok(name + ': hidden', o.vis === 0, JSON.stringify(o));
      else {
        ok(name + ': one back per enemy card', o.all === o.n && o.vis === o.n, JSON.stringify(o));
        ok(name + ': about slot size', o.w >= o.slot * .75 && o.w <= o.slot * 1.15);
        ok(name + ': behind the board, clear of the bars', o.bot <= o.slotTop + 2 && o.bot >= o.slotTop - 40 && o.top >= o.barBot - 4);
        await p.screenshot({ path: `/tmp/oh-${name}.png` });
        if (name === 'pc' || name === 'mac') { const L = await p.evaluate(() => { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width) } }; return { bn: r('.bn'), hint: r('.hint'), phs: r('#phs') } });
          ok(name + ': turn and status stacked above TURN PHASE, same width', L.bn.b <= L.hint.t + 1 && L.hint.b <= L.phs.t && Math.abs(L.bn.w - L.phs.w) <= 2 && Math.abs(L.hint.w - L.phs.w) <= 2 && Math.abs(L.bn.l - L.phs.l) <= 2, JSON.stringify(L)); }
        for (const n of [1, 5, 7, 10]) { await p.evaluate(n => { const h = G.players[1].hand, c = h[0] || G.players[1].deck[0]; G.players[1].hand = Array(n).fill(c); render() }, n); await p.waitForTimeout(150); o = await look(); if (n === 7) { await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/oh7-${name}.png` }); } ok(`${name}: follows count ${n}`, o.vis === n, String(o.vis));
          const f = await p.evaluate(() => { const r = [...document.querySelectorAll('.ohand img')].map(e => e.getBoundingClientRect()), b = document.querySelector('.pers .pln').getBoundingClientRect(); return { l: Math.min(...r.map(x => x.left)), r: Math.max(...r.map(x => x.right)), bl: b.left, br: b.right, vw: innerWidth } });
          ok(`${name}: ${n} cards stay inside the board width`, f.l >= Math.max(0, f.bl) - 1 && f.r <= Math.min(f.vw, f.br) + 1, JSON.stringify(f)); }
        await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/oh10-${name}.png` });
        // a draw must fly into the new back, then leave it visible
        await p.waitForTimeout(900); const d = await p.evaluate(async () => { const h = G.players[1].hand; G.players[1].hand = h.slice(0, 4); render(); await new Promise(r => setTimeout(r, 900)); G.players[1].hand = h.slice(0, 5); render(); const last = () => document.querySelector('.ohand img:last-child'); await new Promise(r => setTimeout(r, 60)); const mid = last().style.visibility; await new Promise(r => setTimeout(r, 900)); return { mid, end: last().style.visibility } });
        ok(name + ': draw flies into the new back', d.mid === 'hidden' && d.end !== 'hidden', JSON.stringify(d));
      }
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
