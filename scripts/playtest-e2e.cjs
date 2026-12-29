// Browser playtest against a LOCAL server (scripts/playtest-server.ts, in-memory DB). Never touches production.
//   node scripts/playtest-e2e.cjs            (needs the `playwright` package + Chromium, preinstalled in the Claude Code cloud image)
// Covers: bot games to the end (5 in parallel), mobile-viewport EMULATION (not real devices), character-ability notice,
// back-to-lobby button, optional Google Form button, and PvP with two browser contexts incl. resume after refresh.
const { chromium, devices } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const PORT = process.env.PORT || 8791, BASE = `http://127.0.0.1:${PORT}`, BOT_GAMES = +(process.env.BOT_GAMES || 5);
const SHOTS = process.env.SHOTS_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'vcz-shots-'));
const results = [], errors = []; let expectStale = false;
const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

function watch(page, tag) {
  page.on('pageerror', e => errors.push(`${tag} pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text()) && !(expectStale && /403/.test(m.text()))) errors.push(`${tag} console: ${m.text()}`); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url()) && !(expectStale && /\/rooms\/[A-Z0-9]{5}\?since=-1/.test(r.url()))) errors.push(`${tag} HTTP ${r.status()} ${r.url()}`); });
}
// records every battle notification the page draws (text only) so the checks below can compare both screens
const spy = ctx => ctx.addInitScript(() => { window.__nt = []; new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(n => { const x = n.querySelector && n.querySelector('.x'); if (x && /^(n|n )/.test(n.className || '')) window.__nt.push(x.textContent); }))).observe(document, { subtree: true, childList: true }); });
const turnOf = async page => +((await page.locator('#app .bar').first().innerText()).match(/เทิร์น\s+(\d+)/) || [0, 0])[1];

/** The big Play Battle button opens a choice of modes; BOT BATTLE starts the game. */
const lobbyReady = async p => { await p.waitForSelector('#lb, #pvb'); };
const startBot = async p => { await lobbyReady(p); await p.click((await p.locator('#pvb').count()) ? '#pvb' : '#lb'); if (await p.locator('#psbot').count()) await p.click('#psbot'); };
/** Phone portrait keeps "create room" behind Play Battle > ONLINE PVP; wider layouts have it on the lobby. */
const openCreate = async p => { await lobbyReady(p); if (await p.locator('#pvb').count()) { await p.click('#pvb'); await p.click('#pspvp'); await p.click('#psc'); } else if (await p.locator('#lb.lbmain').count()) await p.click('#lc'); else { await p.click('#lb'); await p.click('#pspvp'); await p.click('#psc'); } };

/** Plays one game against the bot through the UI: summon, attack when possible, end turns. Returns 'finished' or 'stuck'. */
async function playBot(page, tag, maxMs = 600000) {
  await page.addLocatorHandler(page.locator('#bigpop'), async () => { await page.locator('#bigpop').click({ timeout: 2000 }).catch(() => {}); });   // an effect pop-up can cover a button at any moment: tap it away as a player does
  await startBot(page);
  const t0 = Date.now(), summoned = new Set(), attacked = new Set(); let noticeChecked = false;
  while (Date.now() - t0 < maxMs) {
    if (await page.locator('#again').count()) return 'finished';
    if (await page.locator('.resp [data-r="-1"]').count()) { await page.click('.resp [data-r="-1"]'); continue; }
    if (await page.locator('.resp [data-r]').count()) { await page.locator('.resp [data-r]').first().click(); continue; }   // an ability asks for a target: take the first
    if (await page.locator('#bigpop').count()) { await page.locator('#bigpop').click({ timeout: 2000 }).catch(() => {}); continue; }   // effect pop-up stays up until tapped
    const nx = page.locator('#nx');
    if (await page.locator('#lfy').count()) {   // lifted card: pick cards first when it asks (the button stays locked until then)
      const y = page.locator('#lfy');
      if (await y.isVisible() && await y.isEnabled()) await y.click(); else if (await page.locator('.lfp .pk:not(.on)').first().isVisible()) await page.locator('.lfp .pk:not(.on)').first().click(); else await page.waitForTimeout(250);
      continue; }   // lift-confirm (evolve/fuse/spell)
    if (await page.locator('#cx').count()) { await page.click('#cx'); continue; }   // leave a half-finished targeting mode
    if (!(await nx.count()) || !(await nx.isEnabled())) { await page.waitForTimeout(250); continue; }
    const turn = await turnOf(page), main = /ไปเฟสต่อสู้/.test(await nx.innerText());
    if (main && !summoned.has(turn)) {
      summoned.add(turn);
      const n = await page.locator('.hand .c:not(.nt)').count();
      for (let i = 0; i < n; i++) {
        await page.locator('.hand .c:not(.nt)').nth(i).click();
        if (!noticeChecked) {   // first card with effects opened (character, spell or trap): it must list them
          const txt = await page.locator('#md .box').textContent();   // abilities sit in their own tab
          if (/•/.test(txt)) { noticeChecked = true; ok(`${tag}: card detail lists its abilities / effects`, /(ความสามารถ|ผลของเวทมนตร์|เงื่อนไขและผลของกับดัก|ข้อความการ์ด)[^•]*•[\s\u200b]*[^\s\u200b•]/.test(txt)); }
        }
        const b = page.locator('#md button[data-k]', { hasText: 'เรียก' });
        if (await b.count()) { await b.first().click(); break; }
        await page.click('#cl');
      }
      if (await page.locator('#md.on #cl').count()) await page.click('#cl', { timeout: 3000 }).catch(() => {});
    }
    if (!main && !attacked.has(turn)) {
      attacked.add(turn);
      const units = page.locator('[data-z="f"][data-s="0"][data-uid]:not(.nt)');   // units that cannot attack are not tappable
      for (let i = 0; i < await units.count(); i++) {
        await units.nth(i).click();
        const a = page.locator('#md button[data-k]', { hasText: 'โจมตี' });   // usually a tap goes straight to target picking; a unit with more actions opens its menu
        if (await a.count()) await a.first().click();
        const tgt = page.locator('.c.tg, .lp.tg').first();
        if (await tgt.count()) {
          await tgt.click(); await page.waitForTimeout(120);
          for (const id of ['#aco', '#lfy']) if (await page.locator(id).count()) await page.click(id, { timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(150); break;
        }
        if (await page.locator('#cl').count()) await page.click('#cl', { timeout: 3000 }).catch(() => {});
      }
    }
    if (await nx.isEnabled()) await nx.click().catch(() => {});
    await page.waitForTimeout(120);
  }
  console.log('STUCK', tag, await page.evaluate(() => ((document.querySelector('#app .bar') || {}).innerText || '') + ' | md=' + ((document.querySelector('#md.on') || {}).innerText || '').slice(0, 120) + ' | extra=' + [...document.querySelectorAll('#eli,#ask,#lft,#bigpop,#rvl')].map(e => e.id + ':' + e.innerText.slice(0, 80)).join(';') + ' | nx=' + ((document.querySelector('#nx') || {}).outerHTML || '').slice(0, 90) + ' | hint=' + ((document.querySelector('.hint') || {}).innerText || '')));
  return 'stuck';
}

(async () => {
  const srv = process.env.E2E_NOSPAWN ? { kill() {} } : spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] });   // E2E_NOSPAWN=1: use a server you started yourself on PORT
  if (!process.env.E2E_NOSPAWN) await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('server exited ' + c))); setTimeout(() => rej(new Error('server start timeout')), 90000); });
  const browser = await chromium.launch();
  { const nc = browser.newContext.bind(browser); browser.newContext = async o => { const c = await nc(o); await c.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_pm', 'normal'); localStorage.setItem('vcz_cf', '{"a":0,"s":0,"p":0}'); /* this run plays the game, it does not test the beginner confirms */ } catch (e) {} }); return c; }; }   // first-time tutorial would cover the lobby buttons
  try {
    // ---- 0. new in-game views: graveyard of both sides, Evolution pile with card detail ----
    { const ctx = await browser.newContext(), p = await ctx.newPage(); watch(p, 'views'); await p.goto(BASE + '/play'); await startBot(p); await p.waitForSelector('#nx');
      for (const side of ['0', '1']) {
        await p.click(`[data-g="${side}"]:visible`); await p.waitForSelector('#gx');
        ok(`graveyard button opens the ${side === '0' ? 'own' : 'opponent'} graveyard`, /สุสาน/.test(await p.locator('#md .box').innerText()));
        await p.click('#gx'); }
      if (await p.locator("#exb:visible, .pile.exp:visible").count()) {
        await p.click("#exb:visible, .pile.exp:visible"); await p.waitForSelector('#exc');
        const n = await p.locator('[data-ei]').count();
        if (n === 0) ok('Evolution pile says so when it is empty (nothing bought yet)', /ยังไม่มีการ์ดในเด็คอีโว/.test(await p.locator('#md .box').innerText()));
        else { await p.locator('[data-ei]').first().click(); await p.waitForSelector('#cl'); await p.click('#cl');
          ok('Evolution pile: tapping a card opens Card Detail and closing returns to the pile', await p.locator('#exc').count() === 1, n + ' cards'); } }
      await ctx.close(); }
    // ---- 1. lobby, in-game feedback form ----
    { const ctx = await browser.newContext(), p = await ctx.newPage(); watch(p, 'lobby'); await p.goto(BASE + '/play'); await lobbyReady(p);
      ok('desktop: /play shows the lobby (not blank)', /VAreCrazy Card Battle/.test(await p.locator('#md').innerText()));
      ok('in-game feedback button in the lobby opens the form', (await p.locator('#md .fbb').count()) >= 1 && (await p.locator('#md .fbb').first().click(), await p.locator('#fbm textarea').count()) === 1);
      await ctx.close(); }

    // ---- 2. five bot games in parallel to the end ----
    { const ctxs = await Promise.all(Array.from({ length: BOT_GAMES }, () => browser.newContext({ viewport: { width: 420, height: 900 } })));
      const outs = await Promise.all(ctxs.map(async (c, i) => { await spy(c); const p = await c.newPage(); watch(p, `bot${i + 1}`); await p.goto(BASE + '/play'); await lobbyReady(p); const r = await playBot(p, `bot${i + 1}`);
        let again = null; if (r === 'finished') { again = await p.locator('#again').innerText(); }
        const nt = await p.evaluate(() => window.__nt); return { r, again, p, nt }; }));
      ok(`bot: ${BOT_GAMES} games played to the end without hanging`, outs.every(o => o.r === 'finished'), outs.map(o => o.r).join(','));
      ok('Notify bot: notices appear, are Thai, perspective-correct and never repeat a turn-start', outs.every(o => o.nt.length > 3 && o.nt.every(t => !/ผู้เล่น \d|Player [12]|มอนสเตอร์|undefined|NaN/.test(t)) && o.nt.some(t => /คุณ/.test(t)) && o.nt.some(t => /ฝ่ายตรงข้าม/.test(t)) && new Set(o.nt.filter(t => /เริ่มแล้ว/.test(t))).size === o.nt.filter(t => /เริ่มแล้ว/.test(t)).length), outs.map(o => o.nt.length).join(','));
      await Promise.all(outs.map(async o => { await o.p.waitForFunction(() => window.__nt.some(t => /ชนะ|แพ้/.test(t)), null, { timeout: +(process.env.NOTE_WAIT || 60000) }).catch(() => {});   // notices are shown one at a time, so the last one can lag behind the result box
        o.nt = await o.p.evaluate(() => window.__nt); }));
      ok('Notify bot: a win/lose notice is shown at the end', outs.every(o => o.nt.some(t => /ชนะ|แพ้/.test(t))), outs.map(o => o.nt.slice(-4).join(' / ')).join(' || '));
      ok('game-over button says "กลับหน้าหลัก"', outs.every(o => o.again === 'กลับหน้าหลัก'), outs.map(o => o.again).join(','));
      const o = outs[0]; if (o.r === 'finished') { await o.p.click('#again'); await o.p.waitForSelector('#lb, #pvb'); ok('"กลับหน้าหลัก" returns to the lobby (no new game started)', (await o.p.locator('#nx').count()) === 0); }
      await Promise.all(ctxs.map(c => c.close())); }

    // ---- 3. mobile viewport EMULATION (Chromium with phone viewport/UA; NOT real iOS/Android devices) ----
    for (const name of ['Pixel 5', 'iPhone 13']) {
      const ctx = await browser.newContext({ ...devices[name] }), p = await ctx.newPage(); watch(p, name); await p.goto(BASE + '/play'); await lobbyReady(p);
      const overflow = async () => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`${name} (emulated): lobby fits the screen`, (await overflow()) <= 1, `overflow ${await overflow()}px`);
      await p.screenshot({ path: path.join(SHOTS, `${name.replace(' ', '')}-lobby.png`) });
      await startBot(p); await p.waitForSelector('#nx'); await p.waitForTimeout(800);
      ok(`${name} (emulated): board fits the screen`, (await overflow()) <= 1, `overflow ${await overflow()}px`);
      await p.screenshot({ path: path.join(SHOTS, `${name.replace(' ', '')}-board.png`) });
      await ctx.close();
    }

    // ---- 4. PvP with two contexts: create, join by link, refresh mid-game (resume), surrender, no re-entry ----
    { const ca = await browser.newContext({ viewport: { width: 420, height: 900 } }), cb = await browser.newContext({ viewport: { width: 420, height: 900 } });
      await spy(ca); await spy(cb); const a = await ca.newPage(), b = await cb.newPage(); watch(a, 'pvpA'); watch(b, 'pvpB'); b.on('dialog', d => d.accept()); a.on('dialog', d => d.accept());
      await a.goto(BASE + '/play'); await openCreate(a); await a.waitForSelector('#rgo'); await a.click('#rgo'); await a.waitForSelector('.box.wait');
      const code = (await a.locator('.box.wait div').first().innerText()).trim(); ok('PvP: creator gets a 5-letter room code', /^[A-Z0-9]{5}$/.test(code), code);
      // creator refreshes while waiting -> back in the waiting room
      await a.reload(); await a.waitForSelector('.box.wait'); ok('PvP: refresh while waiting returns to the same waiting room', (await a.locator('.box.wait div').first().innerText()).trim() === code);
      await b.goto(`${BASE}/play?join=${code}`); await b.waitForSelector('#rrd', { timeout: 20000 }); await b.click('#rrd'); await a.waitForSelector('#rst:not([disabled])', { timeout: 20000 }); await a.click('#rst'); await a.waitForSelector('#nx', { timeout: 20000 }); await b.waitForSelector('#nx', { timeout: 20000 });
      ok('PvP: invite link joins and both boards appear', true);
      // a few turns of plain end-turn
      for (let i = 0; i < 6; i++) for (const pg of [a, b]) { const nx = pg.locator('#nx'); if (await nx.isEnabled()) { await nx.click(); await pg.waitForTimeout(250); } }
      await a.waitForTimeout(2500); await b.waitForTimeout(2500);
      { const na = await a.evaluate(() => window.__nt), nb = await b.evaluate(() => window.__nt);   // turn-start notices are intentionally gone: the header and phase box carry the turn
        ok('Notify PvP: no turn-start notice on either screen', ![...na, ...nb].some(t => /เริ่มเทิร์น|เทิร์นของ/.test(t)), na.length + '/' + nb.length);
        ok('Notify PvP: no event shown twice on a screen', [na, nb].every(l => new Set(l).size === l.length), `A:${na.length} B:${nb.length}`);
        ok('Notify PvP: no "ผู้เล่น N"/"Player"/"มอนสเตอร์" in any notice', [...na, ...nb].every(t => !/ผู้เล่น \d|Player [12]|มอนสเตอร์/.test(t))); }
      const tBefore = await turnOf(b);
      await b.reload(); await b.waitForSelector('#nx', { timeout: 20000 });
      await b.waitForTimeout(2500); ok('Notify PvP: after refresh old events are not replayed', (await b.evaluate(() => window.__nt.length)) <= 1, `shown after refresh: ${await b.evaluate(() => window.__nt.length)}`);
      ok('PvP: refresh mid-game resumes the same match (no lobby, same or later turn)', (await b.locator('#lb').count()) === 0 && (await turnOf(b)) >= tBefore, `turn ${tBefore} -> ${await turnOf(b)}`);
      ok('PvP: room is stored for resume while playing', !!(await b.evaluate(() => localStorage.getItem('vcz_room'))));
      await b.click("#lv:visible, #mlv:visible"); await b.click('#ask .asky'); await b.waitForSelector('#again', { timeout: 20000 }); await a.waitForSelector('#again', { timeout: 20000 });
      { await a.waitForTimeout(800); const l = await a.evaluate(() => window.__nt); ok('Notify PvP: opponent surrender is announced to the other screen', l.some(t => /ฝ่ายตรงข้ามยอมแพ้/.test(t)), l.slice(-2).join(' | ')); }
      ok('PvP: surrender ends the match for both; button says "กลับหน้าหลัก"', (await b.locator('#again').innerText()) === 'กลับหน้าหลัก' && (await a.locator('#again').innerText()) === 'กลับหน้าหลัก');
      ok('PvP: stored room cleared after the match ends', !(await b.evaluate(() => localStorage.getItem('vcz_room'))) && !(await a.evaluate(() => localStorage.getItem('vcz_room'))));
      await b.reload(); await b.waitForSelector('#lb, #pvb'); ok('PvP: refresh after the match shows the lobby (finished room is not re-entered)', (await b.locator('#nx').count()) === 0);
      // a stale/finished stored room is dropped with a message
      expectStale = true;
      await a.evaluate(c => localStorage.setItem('vcz_room', JSON.stringify({ code: c, token: 'stale', seat: 0 })), code); await a.reload(); await a.waitForSelector('#lb, #pvb');
      ok('PvP: stale stored room is discarded safely', !(await a.evaluate(() => localStorage.getItem('vcz_room')))); expectStale = false;
      await ca.close(); await cb.close(); }
  } finally { await browser.close(); srv.kill(); }

  const bad = errors.filter((e, i) => errors.indexOf(e) === i);
  ok('no JavaScript errors / failed requests during the run', bad.length === 0, bad.slice(0, 5).join(' | '));
  console.log(`\nSCREENSHOTS: ${SHOTS}`);
  const failed = results.filter(r => !r.pass); console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  fs.writeFileSync(path.join(SHOTS, 'results.json'), JSON.stringify(results, null, 1)); process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('E2E crashed:', e); process.exit(2); });
