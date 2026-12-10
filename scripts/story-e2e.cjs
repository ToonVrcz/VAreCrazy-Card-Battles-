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
    ok('portrait lobby shows Story button inside the viewport', await inView(p));
    await p.locator('[data-story]:visible').first().click(); await p.waitForSelector('#stv .stv-tc', { timeout: 20000 }); ok('tapping the lobby Story button opens story select', true);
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
    const ep = await ec.newPage(); await ep.goto(BASE + '/play?story=1'); await ep.waitForFunction(() => typeof storyHome === 'function' && document.body.innerText.length > 40, null, { timeout: 30000 }); await ep.waitForTimeout(1500); await ep.evaluate(() => storyHome()); await ep.waitForSelector('#stv .stv-sub', { timeout: 10000 });
    await ep.waitForFunction(() => /โหลด Story Mode ไม่ได้/.test(document.querySelector('#stv').innerText), null, { timeout: 10000 }); ok('story API error shows a clear message, not "ต้องเข้าสู่ระบบ"', !/ต้องเข้าสู่ระบบ/.test(await ep.innerText('#stv')));
    await p.evaluate(() => storyHome()); await p.waitForSelector('#stv .stv-tc', { timeout: 20000 });
    ok('story select lists Follow You', /Follow You/.test(await p.innerText('#stv')));
    await p.click('#stv .stv-tc'); await p.waitForSelector('#stv.scene', { timeout: 20000 });
    await p.waitForTimeout(600); await p.screenshot({ path: '/tmp/story-portrait.png' });
    let taps = 0; for (; taps < 80 && !(await p.locator('#stv .stv-panel').count()); taps++) { await p.locator('#stv').click({ position: { x: 150, y: 300 } }); await p.waitForTimeout(40); }
    ok('tapping through the opening reaches the duel panel', await p.locator('#stv .stv-panel').count() === 1, taps + ' taps');
    ok('opening duel uses the fixed deck text', /เด็คสำเร็จ/.test(await p.innerText('#stv')));
    await p.screenshot({ path: '/tmp/story-duel-panel.png' });
    await p.click('text=เริ่มสู้'); await p.waitForSelector('#nx', { timeout: 30000 });
    ok('battle UI appears', await p.evaluate(() => document.body.classList.contains('ingame')));
    await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' })); await p.waitForSelector('.govr', { timeout: 20000 });
    const t = await p.innerText('#md');
    ok('after resigning: defeat, retry offered, no rematch', /แพ้/.test(t) && /ลองใหม่/.test(t) && !/เล่นอีกรอบ|Rematch/.test(t), t.replace(/\s+/g, ' ').slice(0, 120));
    await p.screenshot({ path: '/tmp/story-end.png' });
    await p.click('text=ลองใหม่'); await p.waitForSelector('#nx', { timeout: 30000 }); ok('retry starts a new duel', true);
    const l = await mk({ width: 844, height: 390 }); await l.evaluate(() => storyHome()); await l.waitForSelector('#stv .stv-tc'); await l.click('#stv .stv-tc'); await l.waitForSelector('#stv.scene'); await l.waitForTimeout(600);
    await l.locator('#stv').click({ position: { x: 300, y: 150 } }); await l.waitForTimeout(300); await l.screenshot({ path: '/tmp/story-landscape.png' });
    ok('no horizontal overflow (landscape)', (await l.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  } catch (e) { console.log('CRASH', e.message.split('\n')[0]); out.push(false); } finally { await br.close(); srv.kill(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
