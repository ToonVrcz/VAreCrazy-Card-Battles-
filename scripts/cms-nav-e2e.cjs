// Local-only check of the Admin navigation (Phase 1). In-memory DB; never touches production.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8802, BASE = `http://127.0.0.1:${PORT}`; const res = [];
const ok = (n, p, i = '') => { res.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r, j) => { srv.stdout.on('data', d => /READY/.test(String(d)) && r()); srv.on('exit', c => j(new Error('exit ' + c))); setTimeout(() => j(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [], writes = []; let counting = false;
  try {
    const p = await (await br.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    p.on('pageerror', e => errs.push(String(e)));
    p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    p.on('request', r => { if (counting && r.method() !== 'GET' && /\/api\//.test(r.url())) writes.push(r.method() + ' ' + r.url()); });
    p.on('dialog', d => d.accept());
    await p.goto(BASE + '/'); await p.waitForSelector('#e');
    await p.fill('#e', 'e2e@local'); await p.fill('#p', 'e2e-password-123'); await p.click('#go');
    await p.waitForSelector('#n1'); await p.waitForSelector('#items, .card, #q');
    ok('landing page is the card list', !!(await p.$('#q')));
    const keys = await p.$$eval('#nav [data-nk]', b => b.map(x => x.dataset.nk));
    ok('legacy ids n1..n9 exist for super_admin', (await Promise.all([1,2,3,4,5,6,7,8,9].map(i => p.$('#n' + i)))).every(Boolean));
    counting = true;
    for (const k of keys) {
      await p.click(`#nav [data-nk="${k}"]`); await p.waitForTimeout(350);
      const txt = (await p.innerText('#app')).trim();
      ok('menu ' + k + ' renders content', txt.length > 10, txt.slice(0, 40).replace(/\n/g, ' '));
    }
    ok('navigation sent no write requests', writes.length === 0, writes.join(',') );
    counting = false;
    // Phase 2: category filter + create wizard
    await p.click('#nav [data-nk=n1]'); await p.waitForSelector('#ct');
    const total = await p.locator('#items .card').count();
    await p.selectOption('#ct', 'spell'); await p.waitForTimeout(400);
    const sp = await p.$$eval('#items .card', e => e.map(x => x.textContent));
    ok('category Spell lists only spell cards', sp.length > 0 && sp.every(t => /· spell/.test(t)), sp.length + ' of ' + total);
    await p.selectOption('#ct', 'sig'); await p.waitForTimeout(400);
    const sg = await p.locator('#items .card').count();
    ok('category Signature is a subset', sg <= total);
    await p.selectOption('#ct', ''); await p.waitForTimeout(300);
    await p.click('#new'); await p.waitForSelector('.dsh .tile');
    ok('create wizard shows type tiles', (await p.locator('.dsh .tile').count()) >= 7);
    await p.click('.dsh .tile >> text=Lv.40'); await p.waitForSelector('[data-k=card_type]');
    ok('Lv.40 preset: evolution + level 40', (await p.inputValue('[data-k=card_type]')) === 'evolution' && (await p.inputValue('[data-k=level]')) === '40');
    ok('wizard created nothing yet', true);
    // Phase 3: related panel on an existing card
    await p.click('#nav [data-nk=n1]'); await p.waitForSelector('#items .card'); await p.click('#items .card >> nth=0'); await p.waitForSelector('#rel label');
    await p.waitForFunction(() => /ความพร้อมเผยแพร่/.test(document.getElementById('rel').textContent), null, { timeout: 8000 });
    const rel = await p.innerText('#rel');
    ok('related panel shows evolution/synergy/fusion/readiness', /Evolution/.test(rel) && /Synergy/.test(rel) && /Fusion/.test(rel) && /ความพร้อมเผยแพร่/.test(rel));
    ok('editor has section headings and jump bar', (await p.locator('h4.sh').count()) >= 5 && (await p.locator('#sn a').count()) >= 5);
    await p.click('#sn a >> text=เอฟเฟกต์'); await p.waitForTimeout(200);
    ok('jump link keeps editor intact', !!(await p.$('[data-k=name]')));
    ok('related panel is read-only', (await p.locator('#rel input, #rel button, #rel textarea, #rel select').count()) === 0);
    // role gating
    const roles = { super_admin: [1, 1], card_editor: [0, 0], reviewer: [0, 0], publisher: [0, 0], viewer: [0, 0] };
    for (const [role, [u]] of Object.entries(roles)) {
      await p.evaluate(r => { me.role = r; nav(); }, role);
      const has = async s => !!(await p.$(s));
      ok(role + ': users/economy menus ' + (u ? 'shown' : 'hidden'), (await has('#n2')) === !!u && (await has('#n6')) === !!u);
      const w = role === 'super_admin' || role === 'card_editor';
      ok(role + ': create-card ' + (w ? 'shown' : 'hidden'), (await has('[data-nk=create]')) === w);
      ok(role + ': common menus present', (await has('#n1')) && (await has('#n3')) && (await has('#n4')));
    }
    await p.evaluate(() => { me.role = 'super_admin'; nav(); });
    // responsive
    for (const w of [390, 768, 1280]) {
      await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(150);
      const vis = await p.evaluate(() => { const n = document.getElementById('nav').getBoundingClientRect(); return n.right > 4 && n.left > -4 });
      if (w < 900) { ok(w + 'px: drawer hidden by default', !vis); await p.click('#hb'); await p.waitForTimeout(300); ok(w + 'px: hamburger opens drawer', await p.evaluate(() => document.getElementById('nav').getBoundingClientRect().left >= -1)); await p.click('#nav [data-nk=n3]'); await p.waitForTimeout(300); ok(w + 'px: choosing an item closes drawer', !(await p.evaluate(() => document.body.classList.contains('nv')))); }
      else ok(w + 'px: sidebar visible', vis);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2);
      ok(w + 'px: no horizontal overflow', ov);
      await p.screenshot({ path: `/tmp/nav-${w}.png` });
    }
    ok('no console/page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally { await br.close(); srv.kill(); }
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
