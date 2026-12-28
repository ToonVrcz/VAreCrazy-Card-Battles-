// Local-only: a bot game survives a page reload (phone browsers drop background tabs); quitting or finishing it does not come back.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8861, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 844, height: 390 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_tut', '1'); localStorage.setItem('vcz_anim', 'off') } catch (e) {} });
    const ready = async () => { await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0 && typeof ME !== 'undefined', null, { timeout: 20000 }); await p.waitForTimeout(1500); };
    const mine = () => p.waitForFunction(() => G && G.winner === null && G.active === 0 && G.phase === 'main' && !busy && !G.pending, null, { timeout: 60000 });
    const snapShot = () => p.evaluate(() => G ? JSON.stringify([G.turn, G.phase, G.players.map(x => [x.lp, x.hand.map(c => c.id), x.field.map(u => u && [u.uid, u.hp]), x.deck.length])]) : null);
    const inGame = () => p.evaluate(() => document.body.classList.contains('ingame') && !!G);
    const fresh = async () => { await p.evaluate(() => closeM()); await p.evaluate(() => start()); await mine(); await p.waitForTimeout(800); };

    await p.goto(BASE + '/play'); await ready(); await fresh();
    await p.evaluate(() => { const h = G.players[0].hand.findIndex(c => c.type === 'character' && c.level === 15); if (h >= 0) go({ t: 'summon', hand: h, slot: 0 }, true) }); await p.waitForTimeout(1200);
    const before = await snapShot();
    await p.reload(); await ready();
    ok('reload mid-game puts the player back in the game', await inGame());
    ok('same board, hands, LP and deck', (await snapShot()) === before, before);
    if (!(await inGame())) throw new Error('not resumed');
    await p.evaluate(() => { closeM(); go({ t: 'next' }, true) }); await p.waitForTimeout(500); await p.evaluate(() => go({ t: 'next' }, true));
    await mine().catch(() => {});
    ok('the resumed game keeps playing (bot takes its turn)', await p.evaluate(() => G.turn >= 2 && G.active === 0));

    // reload while the bot is thinking
    await p.evaluate(() => { closeM(); go({ t: 'next' }, true); go({ t: 'next' }, true) }); await p.waitForTimeout(150);
    await p.reload(); await ready(); await mine().catch(() => {});
    ok('reload during the bot turn: the bot finishes and hands the turn back', await p.evaluate(() => !!G && G.active === 0 && G.winner === null));

    // quitting on purpose does not come back
    await p.evaluate(() => closeM()); await p.click('#mnu #mhome', { force: true }).catch(async () => p.evaluate(() => document.querySelector('#mhome').click()));
    await p.waitForTimeout(600); await Promise.all([p.waitForNavigation({ timeout: 10000 }).catch(() => {}), p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent && /^(ตกลง|ยืนยัน|ใช่)/.test(x.textContent.trim()))[0]; b && b.click() })]);
    await ready(); ok('after quitting, reload shows the lobby, not the old game', !(await inGame()));

    // surrender with the flag button on the top bar (portrait phones), also mid bot turn on a slow connection
    const flagQuit = async (botTurn) => {
      await fresh();
      await p.route(/\/play(\?.*)?$/, async r => { await new Promise(x => setTimeout(x, 2500)); await r.continue(); });
      if (botTurn) await p.evaluate(() => { go({ t: 'next' }, true); go({ t: 'next' }, true) });
      await p.waitForSelector('#lv', { timeout: 10000 }); await p.evaluate(() => document.querySelector('#lv').click()); await p.waitForTimeout(400);
      const nav = p.waitForNavigation({ timeout: 15000 }).catch(() => {});
      await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => x.offsetParent && /^(ตกลง|ยืนยัน|ใช่)/.test(x.textContent.trim()))[0]; b && b.click() });
      await p.evaluate(() => { try { render() } catch (e) {} }).catch(() => {});   // the old page is still running while the lobby loads
      await nav; await ready(); await p.unroute(/\/play(\?.*)?$/);
    };
    await p.setViewportSize({ width: 390, height: 844 });
    await flagQuit(false); ok('surrender with the flag goes to the lobby', !(await inGame()));
    await flagQuit(true); ok('surrender during the bot turn goes to the lobby', !(await inGame()));
    await p.setViewportSize({ width: 844, height: 390 });

    // a finished game does not come back
    await fresh(); await p.evaluate(() => { G.winner = 0; render() }); await p.waitForTimeout(500);
    await p.reload(); await ready(); ok('a finished game is not resumed', !(await inGame()));

    // broken or old data falls back to the lobby
    await p.evaluate(() => localStorage.setItem('vcz_botg', JSON.stringify({ v: 1, at: Date.now(), G: { winner: null }, lv: 'easy', key: 1 })));
    await p.reload(); await ready(); ok('broken saved data goes to the lobby and is removed', !(await inGame()) && await p.evaluate(() => !localStorage.getItem('vcz_botg')));
    await fresh(); await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vcz_botg')); s.at = Date.now() - 7 * 3600e3; localStorage.setItem('vcz_botg', JSON.stringify(s)); });
    await p.reload(); await ready(); ok('a game older than 6 hours is not resumed', !(await inGame()));
    ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
