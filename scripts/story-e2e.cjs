// Local-only browser check of Story Mode (scripts/playtest-server.ts, in-memory DB). Never touches production.
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8801, BASE = `http://127.0.0.1:${PORT}`; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  const mk = async (vp) => { const c = await br.newContext({ ...devices['Pixel 5'], ...(vp ? { viewport: vp } : {}) }); await c.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_intro', '1'); } catch (e) {} }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + '/play?story=1'); await p.waitForFunction(() => typeof storyHome === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); return p; };
  try {
    const p = await mk();
    const inView = async pg => pg.evaluate(() => { const vis = [...document.querySelectorAll('[data-story]')].find(b => b.offsetParent !== null); if (!vis) return false; const r = vis.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.width > 20; });
    // the portrait lobby scrolls: Story sits under the eight tiles
    await p.locator('[data-story]:visible').first().scrollIntoViewIfNeeded();
    ok('portrait lobby Story button can be scrolled into view', await inView(p));
    await p.locator('[data-story]:visible').first().click(); await p.waitForSelector('#stv .stm-hero', { timeout: 20000 }); ok('tapping the lobby Story button opens story select', true);
    await p.evaluate(() => stClose()); 
    const lz = await mk({ width: 844, height: 390 }); await lz.waitForTimeout(800);
    ok('landscape lobby shows Story button inside the viewport', await inView(lz)); await lz.screenshot({ path: '/tmp/story-lobby-landscape.png' });
    const gc = await br.newContext({ ...devices['Pixel 5'] }); await gc.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch (e) {} });
    const gp = await gc.newPage(); await gp.goto(BASE + '/play'); await gp.waitForFunction(() => typeof storyEntry === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); await gp.waitForTimeout(1500);
    ok('without ?story=1 the Story button is hidden', await gp.evaluate(() => [...document.querySelectorAll('[data-story]')].every(b => b.offsetParent === null)));
    const nc = await br.newContext({ ...devices['Pixel 5'] }); await nc.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch (e) {} }); await nc.route('**/api/**', r => r.abort());
    const np = await nc.newPage(); await np.goto(BASE + '/play?story=1'); await np.waitForFunction(() => typeof storyEntry === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); await np.waitForTimeout(1500);
    await np.evaluate(() => storyEntry()); await np.waitForSelector('.t', { timeout: 5000 }); ok('no profile: shows the explanation, no story call', /ต้องมีโปรไฟล์/.test(await np.innerText('.t')) && (await np.locator('#stv').count()) === 0);
    await p.screenshot({ path: '/tmp/story-lobby-portrait.png' });
    const ec = await br.newContext({ ...devices['Pixel 5'] }); await ec.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); } catch (e) {} }); await ec.route('**/api/play/story**', r => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"ต้องเข้าสู่ระบบ"}' }));
    const ep = await ec.newPage(); await ep.goto(BASE + '/play?story=1'); await ep.waitForFunction(() => typeof storyHome === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); await ep.waitForTimeout(1500); await ep.evaluate(() => storyHome()); await ep.waitForSelector('#stv .stm-sub', { timeout: 10000 });
    await ep.waitForFunction(() => /โหลด Story Mode ไม่ได้/.test(document.querySelector('#stv').innerText), null, { timeout: 10000 }); ok('story API error shows a clear message, not "ต้องเข้าสู่ระบบ"', !/ต้องเข้าสู่ระบบ/.test(await ep.innerText('#stv')));
    await p.evaluate(() => storyHome()); await p.waitForSelector('#stv .stm-hero', { timeout: 20000 });
    ok('story select lists Follow You', /Follow You/.test(await p.innerText('#stv')));
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/story-home-l.png' }); await p.setViewportSize({ width: 393, height: 727 }); await p.waitForTimeout(300);
    await p.click('#stv .stm-hero button[aria-label^="เล่นเรื่อง"]'); await p.waitForSelector('#stv.scene', { timeout: 20000 });
    await p.waitForTimeout(600); await p.screenshot({ path: '/tmp/story-portrait.png' });
    let taps = 0; for (; taps < 80 && !(await p.locator('#stv .stv-panel').count()); taps++) { await p.locator('#stv').click({ position: { x: 150, y: 300 } }); await p.waitForTimeout(40); }
    ok('tapping through the opening reaches Battle Briefing', await p.locator('#stv .stm-steps').count() === 1, taps + ' taps');
    ok('briefing shows the fixed deck for the opening duel', /เด็คสำเร็จ/.test(await p.innerText('#stv')));
    await p.screenshot({ path: '/tmp/story-briefing.png' });
    await p.evaluate(() => storyDuel('opening-godwa')); await p.waitForTimeout(400);
    ok('storyDuel() without Deck Preparation + confirm does nothing', await p.evaluate(() => !ON && !document.body.classList.contains('ingame')));
    await p.click('#stv button:has-text("เตรียมเด็ค")'); await p.waitForSelector('.stm-confirm');
    ok('fixed-deck prep shows the fixed-deck note and still needs a confirm', /เด็คตายตัว/.test(await p.innerText('#stv')) && await p.locator('#stv .stm-acts .stm-pri[disabled]').count() === 1);
    await p.screenshot({ path: '/tmp/story-deckprep-fixed.png' });
    await p.click('.stm-confirm'); await p.click('#stv .stm-acts button:has-text("ท้าดวล")'); await p.waitForSelector('#nx', { timeout: 30000 });
    ok('battle UI appears', await p.evaluate(() => document.body.classList.contains('ingame')));
    await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' })); await p.waitForSelector('.govr', { timeout: 20000 });
    const t = await p.innerText('#md');
    ok('after resigning the opening duel: defeat, the story goes on, no rematch', /แพ้/.test(t) && /ไปต่อ/.test(t) && !/เล่นอีกรอบ|Rematch/.test(t), t.replace(/\s+/g, ' ').slice(0, 120));
    await p.screenshot({ path: '/tmp/story-end.png' });
    // a phone re-renders after the duel ends (address bar, rotation): the story result must stay, not the PvP end box
    await p.evaluate(() => render()); await p.setViewportSize({ width: 393, height: 690 }); await p.waitForTimeout(600); await p.setViewportSize({ width: 393, height: 727 }); await p.waitForTimeout(600);
    const t2 = await p.innerText('#md');
    ok('a redraw after the duel keeps the story result (no PvP end box, no rematch)', /ไปต่อ/.test(t2) && !/ไม่ได้รับรางวัล|เล่นอีกรอบ|Rematch/.test(t2), t2.replace(/\s+/g, ' ').slice(0, 160));
    await p.click('#md >> text=ไปต่อ'); await p.waitForSelector('#stv.scene', { timeout: 20000 }); ok('the next scene opens', !(await p.evaluate(() => document.body.classList.contains('ingame'))));
    // hub -> quest -> briefing -> deck prep with the player deck
    await p.evaluate(() => { stLeave(); return storyOpen('follow-you'); }); await p.waitForSelector('#stv');
    await p.evaluate(() => { const nodes = STV.script.chapters[0].nodes, n = nodes.findIndex(x => x.kind === 'hub'); STV.cur = { c: 0, n, i: 0 }; storyStep(); }); await p.waitForSelector('.stm-mk');
    await p.waitForTimeout(2500); await p.screenshot({ path: '/tmp/story-hub-p.png' });
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/story-hub-l.png' }); await p.setViewportSize({ width: 393, height: 727 }); await p.waitForTimeout(300);
    await p.evaluate(() => stChapters()); await p.waitForTimeout(300); ok('chapter list shows 4 chapters (2 open from script, 2 locked)', await p.locator('.stm-chr').count() === 4 && await p.locator('.stm-chr:disabled').count() === 3);
    await p.screenshot({ path: '/tmp/story-chapters-p.png' }); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/story-chapters-l.png' }); await p.setViewportSize({ width: 393, height: 727 });
    await p.evaluate(() => stRewards()); await p.waitForTimeout(300); ok('rewards page lists the 5 story items', await p.locator('.stm-rwc').count() === 5); await p.screenshot({ path: '/tmp/story-rewards-p.png' });
    await p.evaluate(() => stBackToHub()); await p.waitForSelector('.stm-mk');
    ok('hub shows 5 quest markers', await p.locator('.stm-mk').count() === 5);
    ok('side nav has 5 entries (adventure, journal, quests, characters, rewards)', await p.locator('#stv .stm-tabbar .stm-nav').count() === 5);
    await p.click('.stm-mk >> nth=0'); await p.waitForSelector('.stm-detail');
    const qd = await p.evaluate(() => ({ ingame: document.body.classList.contains('ingame'), on: !!ON, mode: STV && STV.mode, txt: (document.querySelector('#stv') || {}).innerText || '' }));
    ok('marker opens Quest Detail, not a duel', /QUEST/i.test(qd.txt) && qd.mode === 'quest', JSON.stringify({ ingame: qd.ingame, on: qd.on, mode: qd.mode, txt: qd.txt.slice(0, 60) }));
    await p.screenshot({ path: '/tmp/story-quest.png' });
    await p.click('#stv button:has-text("ออกเดินทาง")'); await p.waitForSelector('#stv');
    for (let i = 0; i < 40 && !(await p.locator('#stv .stm-steps').count()); i++) { await p.locator('#stv').click({ position: { x: 150, y: 300 } }); await p.waitForTimeout(40); }
    ok('after the encounter scenes: Battle Briefing', await p.locator('#stv .stm-steps').count() === 1);
    await p.click('#stv button:has-text("เตรียมเด็ค")'); await p.waitForSelector('.stm-confirm');
    ok('player-deck prep has deck rows + validation + edit button', /Deck Validation/.test(await p.innerText('#stv')) && /จัดเด็ค/.test(await p.innerText('#stv')));
    ok('duel button disabled until confirm', await p.locator('#stv .stm-acts .stm-pri[disabled]').count() === 1);
    await p.screenshot({ path: '/tmp/story-deckprep.png' });
    await p.click('#stv button:has-text("จัดเด็ค")'); await p.waitForSelector('#dcl'); await p.click('#dcl'); await p.waitForSelector('.stm-confirm');
    ok('deck list closes back into Deck Preparation (confirm reset)', await p.locator('.stm-confirm[aria-checked=false]').count() === 1);
    await p.evaluate(() => stDrawer('quests'));
    ok('quest log drawer lists 5 quests', await p.locator('.stm-drawer .stm-row').count() === 5);
    await p.evaluate(() => stDrawer('chars')); ok('characters tab lists the 5 quest targets', await p.locator('.stm-drawer .stm-row').count() === 5);
    await p.evaluate(() => stDrawer('rewards')); ok('rewards tab lists the 5 story items + win reward', await p.locator('.stm-drawer .stm-row').count() === 6);
    await p.evaluate(() => stDrawer('journal')); ok('journal shows chapter progress %', /ความคืบหน้า \d+%/.test(await p.innerText('.stm-drawer')));
    await p.evaluate(() => stDrawer('records')); await p.waitForTimeout(800);
    const rec = await p.innerText('.stm-drawer'); ok('battle records tab renders real data or an honest empty/unavailable state (never fake numbers)', /ยังไม่มีการต่อสู้|ชนะ \d+|โหลดสถิติไม่ได้/.test(rec), rec.replace(/\s+/g, ' ').slice(0, 100));
    const pos = await p.evaluate(() => { const hub = STV.script.chapters.flatMap(c => c.nodes).find(n => n.kind === 'hub'); return hub.targets.every(t => t.map && t.map.x >= 0 && t.map.x <= 100); });
    ok('hub marker positions come from story data (target.map)', pos === true);
    const l = await mk({ width: 844, height: 390 }); await l.evaluate(() => storyHome()); await l.waitForSelector('#stv .stm-hero'); await l.click('#stv .stm-hero button[aria-label^="เล่นเรื่อง"]'); await l.waitForSelector('#stv.scene'); await l.waitForTimeout(600);
    await l.locator('#stv').click({ position: { x: 300, y: 150 } }); await l.waitForTimeout(300); await l.screenshot({ path: '/tmp/story-landscape.png' });
    ok('no horizontal overflow (landscape)', (await l.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  } catch (e) { console.log('CRASH', e.message.split('\n')[0]); try { const pg = br.contexts().flatMap(c => c.pages()).find(x => x.url().includes('/play') && !x.isClosed()); } catch (_) {} out.push(false); } finally { await br.close(); srv.kill(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
