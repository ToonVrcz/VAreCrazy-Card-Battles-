// Local only: a new player draws 40 cards first, then chooses the partner among the characters drawn (arena ON, in-memory DB).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8841, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['port', 390, 844]]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
      const inView = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, s);
      await p.goto(BASE + '/play'); await p.waitForSelector('#wdr').catch(async e => { console.log(await p.evaluate(() => JSON.stringify({ cls: document.body.className, md: document.querySelector('#md').className, txt: document.querySelector('#md').innerText.slice(0, 200), ok: ME.ok, fb: ME.freeBase, k: window.arKnown, g: guideSeen() }))); throw e; }); await p.waitForTimeout(800); await shot('w1');
      ok(tag + ': a new player is asked to draw first, with no partner list yet', (await p.locator('.wpc').count()) === 0 && await inView('#wdr') && await inView('#gsk'));
      await p.click('#wdr'); await p.waitForSelector('#arpk .artl'); await p.waitForTimeout(600); await shot('w2');
      const chars = await p.locator('#arpk .artl').count(); ok(tag + ': partners offered are the drawn characters', chars > 3 && chars < 40, String(chars));
      ok(tag + ': nothing is chosen for the player', await p.locator('#arin').isDisabled() && await inView('#arin'));
      const pick = p.locator('#arpk .artl').nth(2), id = await pick.getAttribute('data-id'); await pick.click(); await p.click('#arin'); await p.waitForSelector('#wpl'); await p.waitForTimeout(500); await shot('w3');
      const st = await p.evaluate(() => API('/arena')); ok(tag + ': the server keeps the chosen partner', st.partner === id, st.partner + ' / ' + id);
      ok(tag + ': drawn cards total 40, partner among them', st.cards.length === 40 && st.cards.includes(id), String(st.cards.length));
      ok(tag + ': play and learn buttons fit', await inView('#wpl') && await inView('#gtu') && await inView('#gsk'));
      await p.click('#wpl'); await p.waitForSelector('body.ingame', { state: 'attached' }); ok(tag + ': the first game uses that partner', await p.evaluate(() => G.players[0].partner && G.players[0].partner.id) === id || await p.evaluate(() => JSON.parse(localStorage.getItem('vcz_learn')).partner) === id);
      // the arena then builds a legal 39-card deck around the chosen partner
      const r = await p.evaluate(async () => { try { const x = await API('/arena/battle', { method: 'POST', body: '{}' }); return x.code ? 'ok' : JSON.stringify(x); } catch (e) { return e.message; } });
      ok(tag + ': an arena battle starts with the chosen partner', r === 'ok', r);
      await c.close();
    }
    ok('no page errors', !errs.length, errs.join(' | '));
  } finally { await br.close(); stop(); }
  console.log(`${out.filter(Boolean).length}/${out.length}`); process.exit(out.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
