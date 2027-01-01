// Local-only: every button on every page follows the purple and gold theme (no plain green / red ones) and its text is readable.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8821, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const scan = () => {
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d ? d / (1 - Math.abs(M + m - 1)) : 0, (M + m) / 2]; };
  const lum = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const cols = t => [...t.matchAll(/rgba?\(([^)]+)\)/g)].map(m => m[1].split(',').map(Number)).filter(c => c.length < 4 || c[3] > .4).map(c => c.slice(0, 3));
  const bad = [], dim = []; let n = 0;
  document.querySelectorAll('button,[role=button]').forEach(b => {
    const r = b.getBoundingClientRect(), s = getComputedStyle(b); if (r.width < 4 || !b.offsetParent && s.position !== 'fixed' || s.visibility === 'hidden') return; n++;
    const bg = [...cols(s.backgroundImage), ...cols(s.backgroundColor)], id = (b.id ? '#' + b.id : b.className ? '.' + b.className : '') + ' "' + b.textContent.trim().slice(0, 24) + '"';
    if (bg.some(c => { const [h, sa, l] = hsl(c); return sa > .3 && l > .12 && (h > 70 && h < 170 || h < 20 || h > 335); })) bad.push(id);
    if (!bg.length || b.disabled || !b.textContent.trim()) return;
    const mid = [0, 1, 2].map(i => bg.reduce((a, c) => a + c[i], 0) / bg.length), fg = cols(s.color)[0]; if (!fg) return; const a = lum(mid), c = lum(fg), k = (Math.max(a, c) + .05) / (Math.min(a, c) + .05); if (k < 4) dim.push(id + ' ' + k.toFixed(1));
  });
  return { n, bad, dim };
};
async function run(arena) {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_SIGNATURE: '1', E2E_SIGNATURE_PUBLISHED: '1', ...(arena ? { E2E_ARENA: 'open' } : {}) }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['port', 390, 844], ['pc', 1600, 900]]) {
      const c = await br.newContext({ viewport: { width, height }, hasTouch: tag !== 'pc' }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      await p.goto(BASE + '/play?story=1&adv=1&tournament=1'); await p.waitForFunction(() => window.arKnown); await p.waitForTimeout(800);
      const check = async n => { await p.waitForTimeout(700); const r = await p.evaluate(scan); if (SHOTS) await p.screenshot({ path: `${SHOTS}/bt-${n}-${tag}.png` }); ok(`${tag}: ${n}`, r.n > 0 && !r.bad.length && !r.dim.length, `${r.n} buttons` + (r.bad.length ? ' COLOUR ' + r.bad.join(' | ') : '') + (r.dim.length ? ' CONTRAST ' + r.dim.join(' | ') : '')); };
      await check(arena ? 'first screen, new account' : 'first screen');
      if (arena) { for (const [n, f] of [['arena modes', "closeM();lobby();pvSheet(document.querySelector('#md'))"], ['arena page', "document.querySelector('.psh [data-arena]').click()"], ['arena draw', "document.querySelector('#arok')?.click()"], ['arena home', "document.querySelector('#arpk .artl')?.click();document.querySelector('#arin')?.click()"], ['exam', 'arenaPage?.()']]) { await p.evaluate(x => { try { (0, eval)(x); } catch (e) {} }, f); await p.waitForTimeout(600); await check(n); } await c.close(); continue; }
      for (const [n, f] of [['lobby', 'lobby()'], ['modes', "lobby();pvSheet(document.querySelector('#md'))"], ['decks', 'deckList()'], ['deck editor', "deckEditor({id:null,name:'x',cards:[],evo:null})"], ['shared decks', 'sharedDecks()'], ['shop', "goTo('shop_cards')"], ['shop Signature', "SHCAT='cards';shop('sig')"], ['packs', "goTo('draw')"], ['draw', 'drawView()'], ['pack draw', "drawView('','lalaping')"], ['collection', 'collection()'], ['profile', 'profile()'], ['history', 'matchHistory()'], ['purchases', 'purchases()'], ['ranking', 'ranking()'], ['events', 'eventsPage()'], ['missions', 'missions()'], ['more', 'more()'], ['settings', 'settingsM()'], ['glossary', 'glossM()'], ['rooms', 'roomList()'], ['bot ladder', 'botLadder()'], ['story', 'storyHome()'], ['guide', 'guide(0)']]) {
        try { await p.evaluate(x => { closeM(); document.querySelectorAll('#ask,#dkc,#stv').forEach(e => e.remove()); (0, eval)(x); }, f); } catch (e) { ok(`${tag}: ${n}`, false, e.message.slice(0, 120)); continue; } await check(n);
      }
      await p.evaluate(() => { closeM(); document.querySelectorAll('#stv').forEach(e => e.remove()); lobby(); uiAsk('ทดสอบ'); }); await check('question box'); await p.evaluate(() => document.querySelector('#ask').remove());
      await p.evaluate(() => { closeM(); start(); }); await p.waitForTimeout(2500); await check('battle'); await p.evaluate(() => { document.querySelector('.hand [data-h], .hand .c')?.click(); }); await check('battle, card picked'); await p.evaluate(() => settingsM()); await check('battle settings'); await p.evaluate(() => { closeM(); G.winner = 0; render(); }); await p.waitForTimeout(4500); await check('result');
      await p.evaluate(() => closeM()); for (const tab of ['home', 'friendly', 'events', 'hall', 'rules']) { await p.evaluate(t => tourneyList(null, t), tab); await check('tournament ' + tab); } await p.evaluate(() => tourneyCreate()); await check('tournament create'); await p.evaluate(() => API('/tournaments/friendly', { method: 'POST', body: JSON.stringify({ name: 'x', size: 8 }) }).then(r => tourneyList(null, 'friendly')).catch(() => {})); await check('tournament room list');
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
}
(async () => { await run(false); await run(true);
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
