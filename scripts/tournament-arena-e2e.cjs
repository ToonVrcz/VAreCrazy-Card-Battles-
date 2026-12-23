// Local only: screenshots of the tournament room and bracket on phone and desktop, several room sizes. Usage: PORT=8817 node scripts/tournament-arena-e2e.cjs <dir>
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8817, BASE = `http://127.0.0.1:${PORT}`, OUT = process.argv[2] || '/tmp';
const VPS = { desk: { width: 1440, height: 900 }, land: { width: 844, height: 390 }, port: { width: 390, height: 844 } };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], report = [];
    const open = async vp => {
      const ctx = await browser.newContext({ viewport: VPS[vp], hasTouch: vp !== 'desk' }), page = await ctx.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); } catch {} });
      await page.goto(`${BASE}/play?tournament=1`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      return page;
    };
    const host = await open('desk'), land = await open('land'), port = await open('port');
    const api = (p, path, body) => p.evaluate(([path, body]) => API(path, body === null ? {} : { method: 'POST', body: JSON.stringify(body) }), [path, body]);
    const shot = async (page, name) => {
      await page.waitForSelector('#tnv .tn-b.ta'); await page.waitForTimeout(700);
      const m = await page.evaluate(() => { const bd = document.querySelector('#tnv .tn-b'), tb = document.querySelector('#tnv .tbk');
        const small = [...document.querySelectorAll('#tnv .tn-b button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 30).map(b => b.textContent);
        return { pageOverflowX: bd.scrollWidth - bd.clientWidth, bracketScroll: tb ? tb.scrollWidth - tb.clientWidth : 0, matches: document.querySelectorAll('#tnv .ta-m').length, slots: document.querySelectorAll('#tnv .ta-slot').length, small }; });
      report.push({ name, ...m });
      await page.screenshot({ path: `${OUT}/${name}.png` });
    };
    // a competitor is first moved to their match page; asking again shows the bracket
    const view = (p, id) => p.evaluate(async id => { await tourneyView(id); if (document.getElementById('tnprep')) await tourneyView(id); }, id);
    for (const size of (process.env.SIZES || '4,6,8,10,12,16,18,24,32').split(',').map(Number)) {
      const { id } = await api(host, '/tournaments/friendly', { name: `VRCZ Arena ${size}`, size, maxLevel: 40, prepSeconds: 300 });
      await view(host, id);
      if (size === 8) { await api(land, `/tournaments/${id}/register`, {}); await api(host, `/tournaments/${id}/bot-add`, { level: 'normal' }); await view(host, id); await view(land, id); await view(port, id);
        await shot(host, 'lobby-desk'); await shot(land, 'lobby-land'); await shot(port, 'lobby-port'); await api(land, `/tournaments/${id}/withdraw`, {}); }
      await api(host, `/tournaments/${id}/bot-add`, { level: 'random', fill: true });
      await host.evaluate(id => API('/tournaments/' + id + '/checkin', { method: 'POST', body: JSON.stringify({ deck: deckIdsOrStarter(), evo: myEvoIds() || [] }) }), id);
      if (size === 16) { await view(host, id); await shot(host, 'lobby16-desk'); }
      await api(host, `/tournaments/${id}/host-start`, {});
      await view(host, id); await shot(host, `bracket-${size}-desk`);
      if (size === 8 || size === 32) { await view(land, id); await view(port, id); await shot(land, `bracket-${size}-land`); await shot(port, `bracket-${size}-port`); }
      if (size === 32) { await host.getByRole('button', { name: '⛶ พอดีจอ' }).click(); await shot(host, 'bracket-32-fit'); }
      for (const p of [host, land, port]) await p.evaluate(() => tnClose());
      if (!process.env.KEEP) await freeHost();
    }
    async function freeHost() { await host.evaluate(() => { localStorage.clear(); localStorage.setItem('vcz_portrait', '1'); }); await host.goto(`${BASE}/play?tournament=1`); await host.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 }); }
    // live match and finished states: the real room answer with a few fields changed, so they can be seen without playing games
    for (const [name, page, kind] of [['live-desk', host, 'live'], ['champion-desk', host, 'done'], ['champion-port', port, 'done'], ['official-desk', host, 'official']]) {
      const { id } = await api(host, '/tournaments/friendly', { name: 'ศึกตัวอย่าง', size: 8, maxLevel: 40, prepSeconds: 300 });
      await api(host, `/tournaments/${id}/bot-add`, { level: 'random', fill: true });
      await host.evaluate(id => API('/tournaments/' + id + '/checkin', { method: 'POST', body: JSON.stringify({ deck: deckIdsOrStarter(), evo: myEvoIds() || [] }) }), id);
      await api(host, `/tournaments/${id}/host-start`, {});
      const d = await api(host, `/tournaments/${id}`, null), t = d.tournament;
      if (kind === 'live') Object.assign(d.matches.find(m => !m.mine), { status: 'playing', roomCode: 'ABCD', winSeat: null, winner: null, wins: [0, 0] });
      if (kind === 'official') { t.kind = 'official'; }
      if (kind === 'done') { t.status = 'finished'; t.champion = 'ผู้เล่น'; d.myMatch = null;
        d.matches.forEach(m => { if (m.round === 1) Object.assign(m, { status: 'done', winSeat: 0, wins: [1, 0] }); });
        d.matches.push({ id: 'f', round: 3, slot: 0, bestOf: 3, status: 'done', gameNo: 2, wins: [2, 0], winSeat: 0, p0: 'ผู้เล่น', p1: '🤖 บอท 5', mine: true, roomCode: null }); }
      await page.route(`**/api/play/tournaments/${id}`, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(d) }));
      await view(page, id); await shot(page, name); await page.evaluate(() => tnClose()); await freeHost();
    }
    // two humans and two bots, played for real: start, automatic move to the two-player page, a spectator opening a pair
    {
      const { id } = await api(host, '/tournaments/friendly', { name: 'ศึกสองคน', size: 4, maxLevel: 40, prepSeconds: 300 });
      await api(land, `/tournaments/${id}/register`, {}); await api(port, `/tournaments/${id}/register`, {});
      await api(host, `/tournaments/${id}/bot-add`, { level: 'normal' });
      for (const p of [host, land, port]) await p.evaluate(id => API('/tournaments/' + id + '/checkin', { method: 'POST', body: JSON.stringify({ deck: deckIdsOrStarter(), evo: myEvoIds() || [] }) }), id);
      await view(land, id); await view(port, id); await view(host, id);
      await host.getByRole('button', { name: '▶ เริ่มแข่ง' }).click();
      const moved = [];
      for (const [name, p] of [['vs-desk', host], ['vs-land', land], ['vs-port', port]]) { await p.waitForSelector('#tnv #tnprep', { state: 'attached', timeout: 12000 }); moved.push(name); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/${name}.png` }); }
      console.log('moved to the match page:', moved.join(','));
      // a fourth person who is not playing opens a pair from the bracket and watches once both sides are ready
      const spec = await open('desk'); await view(spec, id);
      const d = await api(host, `/tournaments/${id}`, null);
      const pair = d.matches.find(m => m.status === 'prep' && m.p0 && m.p1);
      await spec.locator('#tnv .ta-m.tap').first().click(); await spec.waitForSelector('#tnv .tn-b.match'); await shot(spec, 'pair-prep');
      for (const p of [host, land, port]) await p.evaluate(id => API('/tournaments/' + id + '/ready', { method: 'POST', body: '{}' }).catch(() => {}), id);
      await spec.evaluate(() => tnClose()); await view(spec, id);
      await spec.locator('#tnv .ta-m.live').first().click(); await spec.getByRole('button', { name: '👁 ดูแมตช์นี้' }).waitFor({ timeout: 8000 }); await shot(spec, 'pair-live');
      await spec.getByRole('button', { name: '👁 ดูแมตช์นี้' }).click(); await spec.waitForFunction(() => ON && ON.spec && G, null, { timeout: 15000 }); await spec.screenshot({ path: `${OUT}/watching.png` });
      await spec.evaluate(() => leaveRoom()); await spec.waitForSelector('#tnv .ta-m', { timeout: 8000 });
      console.log('spectator watched and came back to the bracket');
    }
    console.log(JSON.stringify(report.map(r => JSON.stringify(r)), null, 1)); console.log('errors', JSON.stringify(errors));
    await browser.close();
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
