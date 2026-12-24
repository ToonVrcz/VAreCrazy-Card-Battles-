// Local-only: Board Element card in the real client (cast, badge, effect on the field), shop lists the new cards purchase-only.
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8815, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_SIGNATURE: '1', E2E_SIGNATURE_PUBLISHED: '1' }, stdio: ['ignore', 'pipe', 'inherit'], detached: true });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [w, h] of [[844, 390], [390, 844]]) {
      const p = await (await br.newContext({ viewport: { width: w, height: h } })).newPage(); p.on('pageerror', e => errs.push(String(e)));
      await p.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_pm', 'fast'); } catch {} });
      await p.goto(BASE + '/play'); await p.waitForFunction(() => typeof start === 'function' && DEFS.length > 0, null, { timeout: 20000 }); await p.waitForTimeout(1200);
      ok(`${w}: new cards are in the card list as purchase-only`, await p.evaluate(() => ['SPL-036', 'TRP-025', 'SPL-046', 'SPL-049'].every(id => BY[id] && BY[id].support)));
      await p.evaluate(() => { start(); const f = DEFS.find(c => c.type === 'character' && c.level === 15 && c.element === 'fire'); G.players[0].hand[0] = BY['SPL-036']; G.active = 0; G.phase = 'main'; G.turn = 3; G.players[0].field[0] = { uid: 900, card: f, hp: f.hp, maxHp: f.hp, atk: f.atk, def: f.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 }; render(); });
      await p.waitForTimeout(300);
      await p.evaluate(() => go({ t: 'cast', hand: 0 })); await p.waitForTimeout(600);
      ok(`${w}: board badge shows the element`, /กระดานธาตุไฟ/.test(await p.textContent('#bde').catch(() => '')));
      ok(`${w}: fire unit got +10/+5`, await p.evaluate(() => { const u = G.players[0].field[0]; return u.auraAtk === 10 && u.auraDef === 5 }));
      await p.evaluate(() => { G.players[0].hand[0] = BY['SPL-046']; G.phase = 'main'; G.active = 0; G.players[0].hand.length = 1; render(); }); await p.evaluate(() => go({ t: 'cast', hand: 0 })); await p.waitForTimeout(600);
      ok(`${w}: Board Wipe clears the board and the badge`, await p.evaluate(() => !G.boardEl && G.players[0].field.every(x => !x)) && !(await p.$('#bde')));
      await p.evaluate(() => shop('elem')); await p.waitForSelector('.shg .shc', { timeout: 8000 }); await p.waitForTimeout(400);
      let t = await p.textContent('.shg'); ok(`${w}: shop "ธาตุกระดาน" tab lists the 20 element cards only`, t.includes('กระดานธาตุไฟ') && !t.includes('ล้างกระดาน') && (await p.$$('.shg .shc')).length === 20);
      await p.evaluate(() => shop('rare')); await p.waitForSelector('.shg .shc', { timeout: 8000 }); await p.waitForTimeout(400);
      t = await p.textContent('.shg'); ok(`${w}: shop "การ์ดหายาก" tab lists the rare cards, no element boards`, t.includes('ล้างกระดาน') && t.includes('ลูกศรทะลวงใจ') && !t.includes('กระดานธาตุไฟ') && (await p.$$('.shg .shc')).length >= 4);
      await p.evaluate(() => shop('sig')); await p.waitForSelector('.shg .shc', { timeout: 8000 }); await p.waitForTimeout(400);
      t = await p.textContent('.shg'); ok(`${w}: Signature tab no longer lists them`, !t.includes('กระดานธาตุไฟ') && !t.includes('ล้างกระดาน'));
      await p.evaluate(() => collection('elem')); await p.waitForTimeout(400);
      ok(`${w}: collection has the new tabs`, (await p.$$('[data-cat="elem"],[data-cat="rare"]')).length === 2);
    }
    ok('no page errors', errs.length === 0, errs.join('|'));
  } finally { await br.close(); try { process.kill(-srv.pid); } catch {} }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
