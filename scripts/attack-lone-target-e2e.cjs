// Owner 2026-12-29: with only one thing to attack, tapping the attacker goes straight to "attack or not". Local only, in-memory DB.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8846, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const pm of ['normal', 'guide']) for (const [tag, w, h] of [['land', 844, 390], ['port', 390, 844]]) {
      const id = pm + ' ' + tag, ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(m => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_pm', m); } catch (e) {} }, pm);
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1000);
      await p.evaluate(() => closeM());
      // a game where I move first, so the bot is not acting underneath the test
      for (let t = 0; t < 12; t++) { await p.evaluate(() => start()); await p.waitForTimeout(2500); if (await p.evaluate(() => G.active === 0 && !busy)) break; }
      // my battle phase, one ready attacker, `foes` enemy characters
      const board = foes => p.evaluate(n => {
        document.getElementById('eli')?.remove(); document.getElementById('lft')?.remove(); document.getElementById('ask')?.remove(); closeM();
        const c = DEFS.find(d => d.type === 'character' && d.level === 15), unit = (uid) => ({ uid, card: { ...c }, hp: 90, maxHp: 90, atk: 30, def: 5, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 });
        G.turn = 3; G.active = 0; G.phase = 'battle'; G.pending = null; G.winner = null;
        G.players[0].field = [unit(901), null, null, null, null, null, null]; G.players[1].field = [n > 0 ? unit(902) : null, n > 1 ? unit(903) : null, null, null, null, null, null];
        G.players[1].back = [null, null, null, null, null]; mode = null; sel = null; SELD = null; busy = false; render();
      }, foes);
      // a new unit is hidden until its flight from the hand lands
      const tap = async () => { await p.waitForFunction(() => { const e = document.querySelector('#app [data-z="f"][data-s="0"][data-i="0"]'); return !!e && getComputedStyle(e).visibility !== 'hidden'; }); await p.waitForTimeout(300); await p.tap('#app [data-z="f"][data-s="0"][data-i="0"]', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400); };
      const pop = () => p.evaluate(() => { const e = document.querySelector('#lft.vs'); return e ? e.innerText : ''; });
      await board(1); await tap(); let t = await pop();
      ok(id + ': one enemy character: one tap asks attack or not', /โจมตีเลย/.test(t));
      await p.click('#lfn', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(300);
      ok(id + ': "no" leaves everything as it was', (await p.evaluate(() => G.players[1].field[0].hp === 90 && !G.players[0].field[0].attacked && !mode)));
      await board(0); await tap(); t = await pop();
      ok(id + ': no enemy character: one tap asks to attack the player', /โจมตีเลย/.test(t) && /ผู้เล่นศัตรู/.test(t));
      const lp = await p.evaluate(() => G.players[1].lp); await p.click('#lfy', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(500);
      ok(id + ': "yes" attacks', await p.evaluate(v => G.players[1].lp < v, lp));
      // the info button still opens the card, also on a unit that is ready to attack
      await board(0); await p.waitForTimeout(1500); await p.tap('#app [data-z="f"][data-s="0"][data-i="0"] .inf', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(500);
      ok(id + ': the i button still shows the card', (await p.locator('.dtl').count()) === 1 && (await pop()) === '');
      await board(2); await tap();
      ok(id + ': two enemy characters: the player still picks', (await pop()) === '' && (await p.evaluate(() => !!mode && mode.k === 'attack')));
      await ctx.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  } finally { await br.close(); srv.kill(); }
  console.log(res.filter(Boolean).length + '/' + res.length); process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
