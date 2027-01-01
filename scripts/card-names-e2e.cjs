// Local only: draws every card face the player can see and measures the two names and the stat numbers against the frame.
// Usage: PORT=8833 node scripts/card-names-e2e.cjs [sheet.png]
const { spawn } = require('node:child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const PORT = process.env.PORT || 8833, BASE = `http://127.0.0.1:${PORT}`;
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT }, detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch {} };
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('READY') && ok()); srv.on('exit', () => no(new Error('server exited'))); setTimeout(() => no(new Error('server timeout')), 90000); });
    const browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 1200, height: 900 } })).newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${BASE}/play?splash=1`); await page.waitForSelector('#spg', { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    const res = await page.evaluate(async () => {
      await document.fonts.load('700 60px Cinzel'); await document.fonts.load('700 60px Kanit', 'กขค');
      const list = Object.values(BY), box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;width:330px;z-index:999'; document.body.append(box);
      const bad = [];
      for (const d of list) {
        // a card as it is shown: themed Fusion results take their numbers from the card in play
        const c = String(d.id).startsWith('FUSR') ? { ...d, hp: 169, atk: 51, def: 18 } : d, fr = frameOf(d);
        VCZ.ref.frame = fr; box.innerHTML = VCZ.svg(view(c, { frame: fr }), {});
        const t = [...box.querySelectorAll('text')].map(e => ({ s: e.textContent, y: +e.getAttribute('y'), b: e.getBBox() }));
        const top = [...box.querySelectorAll('textPath')].map(x => x.getComputedTextLength()), label = t.find(x => x.y >= 1200 && x.y <= 1340);
        const why = [];
        if (top.some(w => w > 575)) why.push('name leaves the ribbon ' + top.map(Math.round));
        if (label && label.b.width > 760) why.push('label ' + Math.round(label.b.width));
        if (d.type === 'character' && t.filter(x => x.y === 1382).length !== 3) why.push('no HP/DEF/ATK');
        // the standard frame has the two stat plates at the bottom: no name may be written across them
        if (/v3\/(base|lv\d+)\.webp/.test(fr) && label && label.y > 1280) why.push('name across the stat plates');
        if (why.length) bad.push(d.id + ' ' + d.name + ': ' + why.join(', '));
      }
      box.remove();
      return { cards: list.length, bad };
    });
    if (process.argv[2]) {
      await page.evaluate(() => {
        const long = Object.values(BY).sort((a, b) => (b.chainName || b.name).length + b.name.length - (a.chainName || a.name).length - a.name.length).slice(0, 8);
        document.body.innerHTML = '<div style="display:grid;grid-template-columns:repeat(4,290px);gap:6px;background:#000;width:1180px">' + long.map(d => { const c = String(d.id).startsWith('FUSR') ? { ...d, hp: 169, atk: 51, def: 18 } : d, fr = frameOf(d); VCZ.ref.frame = fr; return '<div>' + VCZ.svg(view(c, { frame: fr }), {}) + '</div>'; }).join('') + '</div>';
      });
      await page.waitForTimeout(2500); await page.screenshot({ path: process.argv[2], fullPage: true });
    }
    // names written as page text (collection, shop, deck editor) must stay inside their box
    await page.goto(`${BASE}/play?splash=1`); await page.waitForSelector('#spg');
    await page.evaluate(() => refreshMe());
    for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size);
      for (const call of ['collection()', 'shop()', 'deckEditor({id:null,name:"x",cards:[],evo:null})']) {
        await page.evaluate(c => { (0, eval)(c); }, call); await page.waitForTimeout(1500);
        const out = await page.evaluate(() => { const names = new Set(Object.values(BY).flatMap(d => [d.name, d.chainName, dn(d)]).filter(Boolean)); const r = [];
          for (const e of document.querySelectorAll('#md *')) { if (e.children.length || !e.offsetParent) continue; const t = e.textContent.trim(); if (![...names].some(n => t.startsWith(n))) continue;
            const cs = getComputedStyle(e), box = e.getBoundingClientRect(), par = e.parentElement.getBoundingClientRect();
            if ((e.scrollWidth > e.clientWidth + 1 && cs.overflow === 'visible' && e.clientWidth) || box.right > par.right + 2 || box.left < par.left - 2) r.push(t.slice(0, 24)); }
          return r.slice(0, 5); });
        if (out.length) res.bad.push(`${call.split('(')[0]} ${size.width}x${size.height}: ${out.join(' | ')}`);
      }
    }
    console.log(JSON.stringify({ ...res, errors }));
    await browser.close();
    if (errors.length || res.bad.length) process.exitCode = 1;
  } finally { stop(); }
})().catch(e => { console.error(e.message); process.exit(1); });
