// Local-only: PvP is chosen by rules (ลานประลอง / สมรภูมิ). Two brand new players: war is locked, an arena room by invite link, a full match, rematch; then war opens after "ready".
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8847, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['port', 390, 844], ['pc', 1920, 1080]]) {
      const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/pvp-${n}-${tag}.png` }); };
      const page = async url => { const c = await br.newContext({ viewport: { width, height } }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} }); const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(tag + ': ' + e.message)); await p.goto(BASE + (url || '/play')); return p; };
      const PB = tag === 'port' ? '#pvb' : '#lb', draw = async p => { await p.waitForSelector('#arok'); await p.click('#arok'); await p.waitForSelector('#arin'); await p.locator('#arpk .artl').first().click(); };
      const a = await page(); await a.waitForFunction(() => document.body.classList.contains('arenalock')); await a.waitForSelector('#gsk'); await a.click('#gsk'); await a.click(PB); await a.click('.psh [data-arena]'); await draw(a); await a.click('#arin'); await a.waitForSelector('#argo');
      await a.click('[data-back="lobby"]'); await a.click(PB); await a.click('#pspvp'); await a.waitForSelector('.prl');
      ok(tag + ': PvP offers both rule sets, the arena is chosen and the war is locked for a new player', (await a.locator('.prl [data-rule="arena"].on').count()) === 1 && (await a.locator('.prl [data-rule="war"].lk').count()) === 1); await shot(a, '1-choice');
      ok(tag + ': the choice and all four buttons are on screen without scrolling', await a.evaluate(() => [...document.querySelectorAll('.prl button,.pshp .pvbig')].every(b => { const r = b.getBoundingClientRect(); return r.height > 30 && r.top >= 0 && r.bottom <= innerHeight + 1; })));
      await a.click('.prl [data-rule="war"]'); await a.waitForSelector('.exrow'); ok(tag + ': tapping the locked war leads to the exam', true);
      await a.evaluate(() => { closeM(); lobby(); }); await a.click(PB); await a.click('#pspvp'); await a.click('#psc'); await a.waitForSelector('#rgo'); await shot(a, '2-create');
      ok(tag + ': the room form names the arena deck', /เด็คลานประลอง/.test(await a.innerText('#rdk')) && await a.locator('#rgo').isEnabled());
      await a.click('#rgo'); await a.waitForSelector('#cpy'); const code = await a.evaluate(() => ON.code);
      ok(tag + ': the room says it uses the arena rules', /กติกา: ลานประลอง/.test(await a.innerText('#md')));
      const b = await page('/play?join=' + code); await draw(b); ok(tag + ': an invited player without cards draws first, then goes to the room', /ห้องของเพื่อน/.test(await b.innerText('#arin'))); await b.click('#arin');
      await b.waitForSelector('#rrd'); await shot(b, '3-room'); await b.click('#rrd'); await a.waitForSelector('#rst:not([disabled])'); await a.click('#rst');
      for (const p of [a, b]) await p.waitForFunction(() => typeof G !== 'undefined' && G && G.players[0].partner && ON.arena && ON.arena.room); await a.waitForTimeout(800); await shot(a, '4-game');
      ok(tag + ': both play with a partner, and see each other move quickly', await a.evaluate(() => pollGap(ON, G, false, Date.now()) <= 4500));
      const t0 = Date.now(); for (let i = 0; i < 4000; i++) { let over = 0; for (const p of [a, b]) over += await p.evaluate(() => { if (!G || G.winner !== null) return 1; if (!ON.busy && (G.pending ? G.pending.responder === 0 : G.active === 0)) go(E.botPick(G), true); return 0; }); if (over === 2) break; if (Date.now() - t0 > 60000 && await b.evaluate(() => G.turn >= 6)) { await b.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' })); break; } await a.waitForTimeout(250); }
      for (const p of [a, b]) { await p.waitForSelector('#arhome', { state: 'attached', timeout: 30000 }); if (await p.locator('#ardraw').count()) await p.click('#ardraw'); await p.waitForSelector('#arhome'); } const w = await a.evaluate(() => [G.winner, G.turn]);
      const win = w[0] === 0 ? a : b; await shot(win, '5-end'); ok(tag + ': a match is played (given up after a minute) and the winner draws a card', w[1] < 6 || await win.locator('.arget').count() === 1, 'turn ' + w[1]);
      for (const p of [a, b]) await p.locator('#rmx button').first().click(); await a.waitForFunction(() => G && G.winner === null, null, { timeout: 20000 }); ok(tag + ': rematch starts a new arena game', await a.evaluate(() => !!G.players[0].partner));
      await a.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' })); await b.waitForSelector('#arhome', { timeout: 20000 }); ok(tag + ': the second result page shows too', true);
      await b.evaluate(async () => { await API('/arena/ready', { method: 'POST', body: '{}' }); }); await b.evaluate(() => localStorage.setItem('vcz_guide', '1')); await b.goto(BASE + '/play'); await b.waitForSelector(PB); await b.waitForTimeout(2500); await b.click(PB); await b.click('#pspvp'); await b.click('.prl [data-rule="war"]');
      ok(tag + ': once ready the war can be chosen', (await b.locator('.prl [data-rule="war"].on').count()) === 1); await shot(b, '6-war');
      await b.click('#psc'); await b.waitForSelector('#rgo'); await b.click('#rgo'); await b.waitForSelector('#cpy'); ok(tag + ': and its room says so', /กติกา: สมรภูมิ/.test(await b.innerText('#md')));
      const c = await page('/play?join=' + await b.evaluate(() => ON.code)); await c.waitForFunction(() => document.body.classList.contains('arenalock')); await c.waitForTimeout(2500); ok(tag + ': a new player cannot follow a link into a war room', await c.evaluate(() => !ON) && /สมรภูมิ/.test(await c.innerText('body')));
      for (const p of [a, b, c]) await p.context().close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 600)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
