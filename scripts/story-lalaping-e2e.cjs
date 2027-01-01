// Local-only browser check of the LALAPING story (in-memory DB). Usage: PORT=8811 node scripts/story-lalaping-e2e.cjs
const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8811, BASE = `http://127.0.0.1:${PORT}`, OUT = process.env.OUT || '/tmp/lp'; require('node:fs').mkdirSync(OUT, { recursive: true });
let bad = 0; const ok = (n, p, i = '') => { if (!p) bad++; console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' | ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_SIGNATURE: '1', E2E_SIGNATURE_PUBLISHED: '1' }, stdio: ['ignore', 'pipe', 'inherit'], detached: true });
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); setTimeout(() => rej(new Error('timeout')), 120000); });
  const br = await chromium.launch(), errs = [], miss = [];
  try { for (const [nm, vp] of Object.entries({ land: { width: 844, height: 390 }, port: { width: 390, height: 844 }, pc: { width: 1366, height: 768 } })) {
    const c = await br.newContext({ viewport: vp, hasTouch: nm !== 'pc', isMobile: nm !== 'pc' }); await c.addInitScript(() => { try { localStorage.setItem('vcz_guide', '1'); localStorage.setItem('vcz_story_on', '1'); } catch (e) {} });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(nm + ' ' + e.message)); p.on('response', r => { if (r.status() >= 400 && /assets\/story\/lalaping/.test(r.url()) && !/reward-chest/.test(r.url())) miss.push(r.url()); });
    p.on('response', async r => { if (r.status() >= 400 && /api/.test(r.url())) console.log('API', r.status(), r.request().method(), r.url().replace(BASE, ''), (await r.text().catch(() => '')).slice(0, 200)); }); p.on('requestfailed', r => console.log('REQFAIL', r.url())); const shot = async n => { await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/${nm}-${n}.png` }); };
    await p.goto(BASE + '/play?story=1'); await p.waitForFunction(() => typeof storyHome === 'function' && ME.ok, null, { timeout: 60000 }); await p.waitForTimeout(1200);
    await p.evaluate(() => storyHome()); await p.waitForSelector('#stv .stm-hero'); ok(nm + ': three stories on the select page', await p.locator('#stv .stm-hero').count() === 3); await shot('home1');
    await p.locator('#stv .stm-hero').nth(1).scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelectorAll('#stv .stm-hero')[1].scrollIntoView()); await shot('home2');
    await p.locator('#stv .stm-hero').nth(1).locator('.stm-pri', { hasText: 'START' }).click(); await p.waitForSelector('#stv.scene'); await shot('scene');
    for (let i = 0; i < 40 && await p.locator('#stv.scene').count(); i++) { await p.evaluate(() => stTap()); await p.waitForTimeout(20); }
    ok(nm + ': opening leads to the FEAW briefing', /FEAW THE NECRO/.test(await p.innerText('#stv'))); await shot('brief');
    const jump = (cl, cur) => p.evaluate(([cl, cur]) => { STV.cleared = new Set(cl); STV.items = VCZE.storyFlow.itemsOf(STV.script, STV.cleared); STV.cur = cur; STV.li = 0; storyStep(); }, [cl, cur]);
    const hub = await p.evaluate(() => STV.script.chapters[0].nodes.findIndex(n => n.kind === 'hub'));
    await jump(['lp-opening-feaw', 'lp-thomas'], { c: 0, n: hub, i: 0 }); await p.waitForSelector('.stm-mk'); await p.waitForTimeout(1200); ok(nm + ': five markers', await p.locator('.stm-mk').count() === 5);
    const over = await p.evaluate(() => { const M = document.querySelector('.stm-map').getBoundingClientRect(), f = document.querySelector('.stm-mapft').getBoundingClientRect(), b = [...document.querySelectorAll('.stm-mk')].map(x => x.getBoundingClientRect()); const hit = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom; let n = 0; b.forEach((x, i) => { b.forEach((y, j) => { if (j > i && hit(x, y)) n++; }); if (hit(x, f) || x.top < M.top - 2 || x.left < M.left - 2 || x.right > M.right + 2) n++; }); return n; });
    ok(nm + ': markers do not overlap each other or the buttons', over === 0, String(over)); await shot('hub');
    await p.locator('.stm-mk').nth(2).click(); await shot('quest'); await p.evaluate(() => stRewards()); await shot('rewards'); await p.evaluate(() => stChapters()); ok(nm + ': two chapters, no Follow You rows', await p.locator('.stm-chr').count() === 2); await shot('chapters');
    await jump(['lp-opening-feaw', 'lp-thomas'], { c: 0, n: hub, i: 0, phase: 'road', at: 1 }); await shot('road');
    const all = await p.evaluate(() => STV.script.duels.map(d => d.id)); await jump(all, { c: 1, n: 7, i: 0 }); await shot('saint');
    if (nm === 'land') { // a real duel through the server: opening fight, resign, the story still goes on
      await p.evaluate(() => { STV = null; return storyOpen('lalaping'); }); await p.evaluate(() => { STV.cur = { c: 0, n: STV.script.chapters[0].nodes.findIndex(n => n.kind === 'duel'), i: 0 }; storyStep(); });
      await p.click('#stv button:has-text("เตรียมเด็ค")'); await p.click('.stm-confirm'); await p.click('#stv .stm-acts button:has-text("ท้าดวล")'); await p.waitForSelector('#nx', { state: 'attached', timeout: 40000 }).catch(async e => { throw new Error('duel did not start: ' + (await p.innerText('body')).slice(-300)); }); await shot('duel'); ok('opening duel starts', true);
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' })); await p.waitForSelector('.govr', { timeout: 30000 }); await p.waitForTimeout(500); ok('losing the opening duel still moves the story on', /ดำเนินต่อไป/.test(await p.innerText('#md')));
      await p.click('text=ไปต่อ'); await p.waitForSelector('#stv.scene', { timeout: 20000 }); ok('next scene is the shattering crystal', await p.evaluate(() => VCZE.storyFlow.stepAt(STV.script, STV.cur, STV.cleared).scene.img === 'op-05'), await p.evaluate(() => JSON.stringify(STV.cur)));
      await p.evaluate(() => botLadder('lalaping')); await p.waitForTimeout(1500); ok('bot ladder shows the LALAPING enemies', /THOMAS/.test(await p.innerText('#stv'))); await shot('ladder');
      await p.evaluate(() => storyOpen('follow-you')); await p.waitForTimeout(1500); ok('Follow You still opens', await p.evaluate(() => STV.id === 'follow-you'));
    }
    await c.close(); }
    ok('no page errors', !errs.length, errs.slice(0, 3).join(' ; ')); ok('no missing pictures', !miss.length, miss.slice(0, 3).join(' '));
  } catch (e) { ok('script', false, e.message.slice(0, 400)); } finally { await br.close(); try { process.kill(-srv.pid); } catch (e) {} process.exit(bad ? 1 : 0); }
})();
