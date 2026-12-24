// Local only: a friendly room of 7 (room size 8) played to a champion, plus a layout check of a 32-player bracket. Usage: PORT=8813 node scripts/tournament-bracket-e2e.cjs <screenshot-dir>
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8813, BASE = `http://127.0.0.1:${PORT}`, OUT = process.argv[2] || '/tmp';
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), errors = [], P = [];
    for (let i = 0; i < 7; i++) {
      const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`P${i + 1}: ${e.message}`));
      await page.goto(`${BASE}/play?tournament=1`);
      await page.waitForFunction(() => typeof ME !== 'undefined' && ME.ok, null, { timeout: 30000 });
      P.push(page);
    }
    const api = (p, path, body) => p.evaluate(([path, body]) => API(path, body === null ? {} : { method: 'POST', body: JSON.stringify(body) }), [path, body]);
    const { id } = await api(P[0], '/tournaments/friendly', { name: 'ศึกทดสอบ', size: 8, maxLevel: 40, prepSeconds: 300 });
    for (let i = 1; i < 7; i++) await api(P[i], `/tournaments/${id}/register`, {});
    for (const p of P) await p.evaluate(id => API(`/tournaments/${id}/checkin`, { method: 'POST', body: JSON.stringify({ deck: deckIdsOrStarter(), evo: [] }) }), id);
    await P[0].evaluate(id => tourneyView(id), id);
    await P[0].waitForSelector('#tnv .ta-lobby');
    await P[0].screenshot({ path: `${OUT}/1-lobby.png` });
    await P[0].getByRole('button', { name: '▶ เริ่มแข่ง' }).click();
    await P[0].waitForTimeout(2500); await P[0].evaluate(id => tourneyView(id), id); // the first view after the start opens deck prep
    await P[0].waitForSelector('#tnv .tbk .tn-m:not(.tbd)');
    await P[0].locator('#tnv .tbk').scrollIntoViewIfNeeded();
    await P[0].screenshot({ path: `${OUT}/2-started.png` });
    for (let guard = 0; guard < 40; guard++) {
      const d = await api(P[0], `/tournaments/${id}`, null);
      if (d.tournament.status !== 'running') break;
      const who = [];
      for (const p of P) { const m = (await api(p, `/tournaments/${id}`, null)).myMatch; if (m && m.status !== 'done') who.push([p, m]); }
      for (const [p, m] of who) if (m.status === 'prep' && !m.youReady) await api(p, `/tournaments/${id}/ready`, {});
      const done = new Set();
      for (const [p] of who) {
        const m = (await api(p, `/tournaments/${id}`, null)).myMatch;
        if (m && m.status === 'playing' && !done.has(m.code)) { done.add(m.code); await p.evaluate(([c, t]) => API(`/rooms/${c}/leave`, { method: 'POST' }, { authorization: 'Bearer ' + t }), [m.code, m.token]); }
      }
    }
    const end = await api(P[0], `/tournaments/${id}`, null);
    await P[0].evaluate(id => tourneyView(id), id);
    await P[0].waitForSelector('#tnv .ta-champ.won, #tnv .ta-win');
    await P[0].locator('#tnv .tbk').evaluate(e => e.scrollIntoView());
    await P[0].screenshot({ path: `${OUT}/3-champion.png` });
    const champ = await P[0].locator('#tnv .ta-champ.won b, #tnv .ta-win h2').first().textContent();
    // layout of a full 32 bracket: fake data through the real renderer
    for (const [name, vp] of [['4-32p-phone', { width: 844, height: 390 }], ['5-32p-pc', { width: 1600, height: 900 }]]) {
      await P[1].setViewportSize(vp);
      await P[1].evaluate(() => {
        const names = Array.from({ length: 32 }, (_, i) => 'ผู้เล่น ' + (i + 1));
        const matches = Array.from({ length: 16 }, (_, i) => ({ round: 1, slot: i, bestOf: 1, status: 'prep', gameNo: 1, wins: [0, 0], reason: null, p0: names[2 * i], p1: names[2 * i + 1], winner: null, winSeat: null, mine: i === 11, roomCode: null }));
        const r = tnRoot('ตัวอย่าง 32 คน', () => {}), b = tnE('div', 'tn-b'); r.append(b);
        b.append(bracketHtml({ tournament: { kind: 'friendly', size: 32, rounds: 5, champion: null }, players: names.map(n => ({ name: n, status: 'active' })), matches }));
      });
      await P[1].screenshot({ path: `${OUT}/${name}.png` });
    }
    console.log(JSON.stringify({ status: end.tournament.status, champion: champ, matches: end.matches.length, errors }));
    await browser.close();
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
