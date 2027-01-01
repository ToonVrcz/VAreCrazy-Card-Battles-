// Local-only: the partner can be chosen on every deck page (owner 2026-12-30): deck list, war deck editor, compact view, arena deck; an unsaved deck is kept.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8826, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['small', 667, 375], ['port', 390, 844], ['p360', 360, 640], ['pc', 1920, 1080]]) {
      const c = await br.newContext({ viewport: { width, height }, hasTouch: tag !== 'pc' }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); localStorage.setItem('vcz_guide', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(tag + ': ' + e.message)); p.on('dialog', d => d.accept().catch(() => {}));
      const shot = async n => { if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); } };
      const server = () => p.evaluate(async () => { const s = await API('/arena'); return { p: s.partner, owned: s.owned }; });
      const seen = sel => p.evaluate(q => { const a = [...document.querySelectorAll(q)]; return a.length > 0 && a.every(e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= 40 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 && !!h && (h === e || e.contains(h)); }); }, sel);
      const swap = async n => { await p.waitForSelector('#pkp .artl'); const now = (await server()).p, id = await p.evaluate(([x, k]) => [...document.querySelectorAll('#pkp .artl')].map(e => e.dataset.id).filter(i => i !== x)[k], [now, n]); await p.click(`#pkp .artl[data-id="${id}"]`); await p.click('#pkp [data-ok]'); await p.waitForSelector('#pkp', { state: 'detached' }); return id; };
      await p.goto(BASE + '/play'); await p.waitForFunction(() => document.body.classList.contains('arenalock'));
      // a new player: the arena deck
      await p.evaluate(() => { closeM(); lobby(); pvSheet(document.querySelector('#md')); }); await p.click('.psh [data-arena]'); await p.click('#arok'); await p.waitForSelector('#arin'); if (await p.locator('#arpk').count()) await p.locator('#arpk .artl').first().click(); await p.click('#arin'); await p.click('#ardk'); await p.waitForSelector('#arcnt');
      const first = await p.evaluate(() => document.querySelector('#dl [data-m]:not([disabled])').dataset.m); await p.locator(`#dl [data-m="${first}"]`).first().click(); ok(tag + ': arena deck: one card taken out, not saved', /^38\/39/.test(await p.innerText('#arcnt')));
      await p.click('#archg'); await p.waitForSelector('#pkp .artl'); await shot('p1-pick'); ok(tag + ': chooser: buttons are on screen', await seen('#pkp .pkh button'));
      const a = await swap(0); const n1 = parseInt(await p.innerText('#arcnt'));
      ok(tag + ': arena deck: new partner saved on the server and shown', (await server()).p === a && (await p.innerText('.ardh')).includes(await p.evaluate(i => BY[i].chainName || BY[i].name, a)));
      ok(tag + ': arena deck: the unsaved deck is kept (at most the new partner leaves)', n1 >= 35 && n1 <= 38, String(n1));
      ok(tag + ': arena deck: no card above what is owned', await p.evaluate(() => [...document.querySelectorAll('#dl .dcg')].every(e => { const m = e.querySelector('.dco'); if (!m) return true; const [x, y] = [...m.querySelectorAll('b')].map(b => parseInt(b.textContent)); return x <= y; })));
      await p.click('#dvc'); await p.waitForSelector('#dkc .kpt:not([hidden])'); await shot('p2-compact'); ok(tag + ': compact view: partner button is on screen', await seen('#dkc .kpt')); await p.click('#dkc .kpt'); const b = await swap(1);
      ok(tag + ': compact view: partner changed, still in the compact view', (await server()).p === b && (await p.locator('#dkc').count()) === 1);
      await p.click('#dkc [data-k="v"]'); await p.click('#dau'); await p.click('#arsave'); await p.waitForSelector('#argo'); ok(tag + ': arena deck saves after the change', true);
      // the war deck pages
      await p.evaluate(async () => { await API('/arena/ready', { method: 'POST', body: '{}' }); }); await p.reload(); await p.waitForFunction(() => window.arKnown && ME.ok && !document.body.classList.contains('arenalock'));
      await p.evaluate(() => { closeM(); deckList(); }); await p.waitForSelector('.ptb:not([hidden]) img'); await shot('p3-list'); ok(tag + ': deck list: partner row on screen without scrolling', await seen('.ptb button'));
      await p.click('.ptb button'); const d = await swap(2); ok(tag + ': deck list: changed and shown', (await server()).p === d && (await p.innerText('.ptb')).includes(await p.evaluate(i => BY[i].chainName || BY[i].name, d)));
      await p.click('#dnw'); await p.waitForSelector('.ptb:not([hidden]) img'); await p.click('#dau'); const h0 = await p.innerText('#dh'); await p.fill('#dn', 'ทดสอบ'); await shot('p4-editor');
      await p.locator('.ptb button').scrollIntoViewIfNeeded(); await p.click('.ptb button'); const e = await swap(3); ok(tag + ': war editor: changed, unsaved deck and name kept', (await server()).p === e && (await p.innerText('#dh')) === h0 && (await p.inputValue('#dn')) === 'ทดสอบ');
      await p.locator('.ptb button').click(); await p.waitForSelector('#pkp .artl'); await p.locator('#pkp .artl').nth(4).click(); await p.click('#pkp [data-c]'); ok(tag + ': back without confirming changes nothing', (await server()).p === e);
      await p.click('#dvc'); await p.waitForSelector('#dkc .kpt:not([hidden])'); await shot('p5-warcompact'); ok(tag + ': war compact view: partner button and top buttons on screen', await seen('#dkc .kpt, #dkc .kb button')); await p.evaluate(() => { localStorage.setItem('vcz_deck_view', 'n'); });
      // the partner picked here is the one in the next bot game, and a change during a game does not touch that game
      await p.reload(); await p.waitForFunction(() => window.arKnown && ME.ok && DEFS.length > 0); await p.evaluate(() => { closeM(); deckList(); }); await p.waitForSelector('.ptb:not([hidden]) img'); await p.click('.ptb button'); const g1 = await swap(5);
      await p.evaluate(() => { closeM(); start(); }); await p.waitForTimeout(600); ok(tag + ': the next bot game uses the partner picked on the deck page', await p.evaluate(i => G.players[0].partner && G.players[0].partner.id === i, g1));
      ok(tag + ': no way to change the partner on the battle screen', (await p.locator('.ptb:visible, .kpt:visible, #pkp').count()) === 0);
      ok(tag + ': another player’s card is refused', await p.evaluate(async () => { const s = await API('/arena'), no = s.characters.find(i => !s.owned.includes(i)); if (!no) return true; try { await API('/arena/partner', { method: 'PUT', body: JSON.stringify({ partner: no }) }); return false; } catch (x) { return true; } }));
      await c.close();
    }
    ok('no JS errors', errs.length === 0, [...new Set(errs)].join(' | ').slice(0, 600));
  } catch (e) { console.log('CRASH', e.message.slice(0, 900)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
