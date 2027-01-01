/* Battle juice (owner 2027-01-01): clash scene on a hit, turn/phase banner with an off switch, fanned hand, thin card borders. */
const { chromium } = require('playwright'); const { spawn } = require('node:child_process');
const PORT = +(process.env.PORT || 8864);
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  await new Promise(r => srv.stdout.on('data', d => /READY/.test(String(d)) && r()));
  const br = await chromium.launch(); let bad = 0;
  const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' — ' + x)); if (!c) bad++; };
  try {
    const p = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch (e) {} });
    await p.goto(`http://127.0.0.1:${PORT}/play`);
    await p.waitForFunction(() => typeof start === 'function' && typeof DEFS !== 'undefined' && DEFS.length > 0); await p.waitForTimeout(1500);
    await p.evaluate(() => { closeM(); start(); }); await p.waitForTimeout(1500);
    await p.evaluate(() => { document.getElementById('bigpop')?.remove(); document.getElementById('lft')?.remove(); });
    const push = (ev) => p.evaluate((ev) => { const names = DEFS.filter(d => d.type === 'character' && BY[d.id].img).slice(0, 2).map(d => d.name); const e = { ...ev, id: (G.evSeq = (G.evSeq || 0) + 1), turn: G.turn }; G.events = G.events || []; if (e.t === 'hit_detail') { e.card = names[0]; e.to = names[1]; } G.events.push(e); render(); }, ev);

    await push({ t: 'hit_detail', p: 0, v: 17, why: '↳ test' }); await p.waitForTimeout(350);
    const c = await p.evaluate(() => { const x = document.getElementById('clash'); if (!x) return null; return { dmg: x.querySelector('.cdm')?.textContent, imgs: x.querySelectorAll('img').length, pe: getComputedStyle(x).pointerEvents, w: Math.round(x.querySelector('img').getBoundingClientRect().width) }; });
    ok('a hit shows the clash scene with both cards and the damage', !!c && c.dmg === '-17' && c.imgs === 2, JSON.stringify(c));
    ok('the clash cards are big and the scene never blocks taps', !!c && c.w >= 110 && c.pe === 'none', c && c.w);
    await p.waitForTimeout(1450); /* owner 2027-01-02: it was too fast to follow */
    ok('the scene stays long enough to read (still up at 1.8 s)', await p.evaluate(() => { const x = document.getElementById('clash'); return !!x && +getComputedStyle(x).opacity > 0.9; }));
    await p.waitForTimeout(1200); ok('the clash scene leaves by itself', await p.evaluate(() => !document.getElementById('clash')));

    await push({ t: 'turn_start', p: 0 }); await p.waitForTimeout(150);
    ok('my turn shows a banner', await p.evaluate(() => document.getElementById('tbn')?.textContent === 'เทิร์นของคุณ'));
    /* the game itself can put up another banner meanwhile, so follow the one that was shown */
    const first = await p.$('#tbn'); await p.waitForTimeout(1100); ok('the banner is gone within a second or so', !!first && !(await first.evaluate(e => e.isConnected)));
    await p.evaluate(() => settingsM()); await p.locator('#sbn').click(); await p.evaluate(() => closeM());
    await p.evaluate(() => document.getElementById('tbn')?.remove());
    await push({ t: 'turn_start', p: 0 }); await p.waitForTimeout(150);
    ok('the banner can be switched off in settings', await p.evaluate(() => !document.getElementById('tbn')));

    await p.evaluate(() => { localStorage.setItem('vcz_anim', 'off'); applyAnim(); }); await push({ t: 'hit_detail', p: 0, v: 9, why: '↳ test' }); await p.waitForTimeout(300);
    ok('animation off shows no clash scene', await p.evaluate(() => !document.getElementById('clash')));
    await p.evaluate(() => { localStorage.setItem('vcz_anim', 'full'); applyAnim(); render(); }); await p.waitForTimeout(400);

    const h = await p.evaluate(() => [...document.querySelectorAll('#app .hand .c')].map(e => ({ r: parseFloat(getComputedStyle(e).rotate) || 0, b: parseFloat(getComputedStyle(e).borderTopWidth) })));
    ok('the hand is fanned', h.length > 2 && h[0].r < 0 && h[h.length - 1].r > 0, h.map(x => x.r).join(','));
    ok('cards in hand have a thin border', h.length && h.every(x => x.b <= 1), h.map(x => x.b).join(','));
    // landscape scales the whole board: the shake must not undo that
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(600);
    const box = () => p.evaluate(() => { const r = document.getElementById('app').getBoundingClientRect(); return Math.round(r.width); });
    const before = await box(); await push({ t: 'hit_detail', p: 0, v: 5, why: '↳ test' }); await p.waitForTimeout(400); const during = await box();
    ok('the shake keeps the landscape board at its size', Math.abs(before - during) <= 2, before + ' -> ' + during);
    ok('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await br.close(); try { process.kill(-srv.pid); } catch (e) {} }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
