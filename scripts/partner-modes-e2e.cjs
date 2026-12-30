// Local-only: partner in Story / Adventure duels on screen (owner 2026-12-30: every mode). The arena switch is ON here. Bot, exam, challenge, practice and tutorial: partner-bot-e2e.cjs; tournaments: tests/partner-main.test.ts.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8829, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS, out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['small', 667, 375], ['port', 390, 844], ['pc', 1920, 1080]]) {
      const c = await br.newContext({ viewport: { width, height } }); await c.addInitScript(() => { try { for (const k of ['vcz_portrait', 'vcz_arena_guide', 'vcz_guide', 'vcz_tut', 'vcz_ult_tip1', 'vcz_ult_tip2']) localStorage.setItem(k, '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      await p.goto(BASE + '/play?adv=1&story=1'); await p.waitForFunction(() => window.arKnown && ME.ok && DEFS.length > 0);
      const mine = await p.evaluate(async () => { const r = await API('/arena/start', { method: 'POST', body: '{}' }); await API('/arena/ready', { method: 'POST', body: '{}' }); return r.partner; });
      await p.reload(); await p.waitForFunction(() => window.arKnown && ME.ok && DEFS.length > 0 && !document.body.classList.contains('arenalock')); await p.waitForTimeout(800);
      await p.evaluate(() => { tutMarkDone(0); tutMarkDone(1); advEntry(); }); await p.locator('#stv .adv-pc').first().click(); await p.waitForSelector('#stv .adv-map');
      await p.evaluate(() => { STV.cleared = new Set(); advStage(2); }); await p.waitForSelector('#stv .adv-det'); await p.locator('#stv .stm-pri').click(); await p.locator('#stv .stm-confirm').click(); await p.locator('#stv .stm-pri').click();
      await p.waitForSelector('body.ingame #ptn', { state: 'attached', timeout: 30000 }); await p.waitForTimeout(3500); if (SHOTS) await p.screenshot({ path: `${SHOTS}/story-${tag}.png` });
      ok(tag + ': my partner is the one I have', await p.evaluate(i => G.players[0].partner.id === i, mine)); ok(tag + ': the boss has a partner and it is shown', await p.evaluate(() => !!G.players[1].partner && !!document.querySelector('#ptnf') && document.querySelector('#ptnf b').innerText.trim() === G.players[1].partner.name));
      const over = await p.evaluate(() => { const hits = []; for (const q of ['#ptn .arpic', '#ptn #ultb', '#ptnf']) { const e = document.querySelector(q); if (!e) { hits.push(q + ' missing'); continue; } const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) hits.push(q + ' off screen');
        document.querySelectorAll('#app button, #lm button, #app .hand .c, #app [data-z="lp"]').forEach(x => { if (x.closest('#ptn,#ptnf')) return; const a = x.getBoundingClientRect(); if (a.width && a.height && a.left < r.right - 2 && a.right > r.left + 2 && a.top < r.bottom - 2 && a.bottom > r.top + 2) hits.push(q + ' over ' + (x.id || x.className || x.textContent.slice(0, 12))); }); } return hits; });
      ok(tag + ': partners cover no button, hand card or LP box', !over.length, over.join(' | '));
      const before = await p.evaluate(() => [G.players[0].partner.id, G.players[1].partner.id].join()); await p.evaluate(async () => { const s = await API('/arena'), o = s.owned.find(i => i !== s.partner); await API('/arena/partner', { method: 'PUT', body: JSON.stringify({ partner: o }) }); }); await p.reload(); await p.waitForSelector('body.ingame #ptn', { state: 'attached', timeout: 30000 }).catch(() => {});
      ok(tag + ': another choice and a reload do not change this duel', (await p.evaluate(() => G && G.players[0].partner ? [G.players[0].partner.id, G.players[1].partner.id].join() : 'no game')) === before); await c.close();
    }
    ok('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('CRASH', e.message.slice(0, 600)); out.push(false); } finally { await br.close(); try { process.kill(-srv.pid); } catch (e) {} }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
