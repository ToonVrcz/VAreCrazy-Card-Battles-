// Local-only: on a landscape phone the main buttons of every pop-up / result page are on screen without scrolling (owner report 2026-12-30).
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8823, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const L15 = "DEFS.find(c=>c.type==='character'&&c.level===15&&c.img)", TRAP = "DEFS.find(c=>c.type==='trap'&&c.img)";
const story = (w, extra) => `(async()=>{const sc=(await API('/story/follow-you')).script,d=sc.duels.find(x=>x.pays&&x.id!=='final-godwa');STV={id:'follow-you',level:'normal',script:sc,cleared:new Set(),items:[],li:0,mode:null};ON={code:'T'+Math.random(),campaign:{story:'follow-you',duel:d.id,result:${extra}}};G.winner=${w ? 0 : 1};await storyEnd()})()`;
// name, needs a battle, code, selector of the buttons that must be seen (default: the last button row)
const LIST = [
  ['buy confirm', 0, `$('#md').className='on';shopConfirm({id:${TRAP}.id,type:'trap',price:{amount:300,currency:'points'},owned:0},'sig',3)`], ['glossary', 0, 'glossM()'], ['settings', 0, 'settingsM()'],
  ['tutorial menu', 0, 'learnMenu()'], ['deck guide', 0, 'deckGuide(0)'], ['element table', 0, "elemInfo('fire',true)"], ['card details', 0, `detail(${L15},'col',0)`, '#md #cl'], ['trap details', 0, `detail(${TRAP},'col',0)`, '#md #cl'],
  ['card reveal', 0, `reveal(${L15},()=>{})`, '.rvb button'], ['welcome', 0, 'welcome()', '#md .box button.g'], ['guide', 0, 'guide(0)'],
  ['story end page', 0, "(async()=>{STV={id:'follow-you',level:'normal'};stEndPage({text:'จบ '.repeat(60)})})()", '#stv .stv-acts button'],
  ['exam notes', 0, "(()=>{examPage()})()", '#exlearn'],
  ['my graveyard', 1, `G.players[0].grave=DEFS.slice(0,14);graveView(0)`], ['enemy graveyard', 1, `G.players[1].grave=DEFS.slice(0,14);graveView(1)`], ['deck in battle', 1, 'deckView()'], ['evolution pile', 1, `G.players[0].extra=DEFS.slice(0,12);extraView()`], ['revive', 1, `G.players[0].grave=DEFS.filter(c=>c.level===15).slice(0,12);reviveChoose(0)`], ['battle settings', 1, 'settingsM()'], ['field card', 1, `detail(G.players[0].hand[0],'h',0,true)`],
  ['bot win', 1, 'G.winner=0;render()', '#md .govr>.acts:last-child button'], ['bot defeat', 1, 'G.winner=1;render()', '#md .govr>.acts:last-child button'],
  ['story win', 1, story(1, `{paid:20,item:null,card:{id:${L15}.id,granted:true}}`)], ['story defeat', 1, story(0, '{}')],
  ['arena win', 1, `G.winner=0;ON={code:'A1',arena:{result:{card:{id:${L15}.id},points:10}}};render()`, '#aragain,#arhome'], ['arena win, card owned', 1, `G.winner=0;ON={code:'A2',arena:{result:{card:{id:${L15}.id,dup:true,refund:40},points:10}}};render()`, '#aragain,#arhome'], ['arena defeat', 1, `G.winner=1;ON={code:'A3',arena:{result:{points:0}}};render()`, '#aragain,#arhome'],
  ['exam passed', 1, 'G.exam=1;G.exUsed=true;G.winner=0;render()'], ['exam failed', 1, 'G.exam=5;G.winner=1;render()'],
];
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['small', 667, 375]]) {
      const c = await br.newContext({ viewport: { width, height }, hasTouch: true }); await c.addInitScript(() => { try { for (const [k, v] of Object.entries({ vcz_portrait: 1, vcz_guide: 1, vcz_intro: 1, vcz_arena_guide: 1, vcz_anim: 'off', vcz_ult_tip1: 1 })) localStorage.setItem(k, v); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('dialog', d => d.accept().catch(() => {})); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      for (const [name, battle, code, sel] of LIST) {
        await p.evaluate(() => { localStorage.removeItem('vcz_botg'); sessionStorage.clear(); }).catch(() => {}); await p.goto(BASE + '/play?story=1&adv=1'); await p.waitForFunction(() => window.arKnown && ME.ok); await p.waitForTimeout(400);
        try {
          await p.evaluate(b => { clearRoom(); closeM(); document.querySelectorAll('.psh,#stv').forEach(e => e.remove()); if (b) { start(); } }, battle); if (battle) { await p.waitForFunction(() => G && G.active === 0 && !busy, null, { timeout: 12000 }); await p.waitForTimeout(500); }
          await p.evaluate(x => { const r = (0, eval)(x); return r && r.then ? r.then(() => 0) : 0; }, code); await p.waitForTimeout(battle ? 4200 : 900);
        } catch (e) { ok(`${tag}: ${name}`, false, 'ERROR ' + e.message.split('\n')[0].slice(0, 160)); continue; }
        const r = await p.evaluate(sel => { let b; if (sel) b = [...document.querySelectorAll(sel)]; else { const a = [...document.querySelectorAll('#md .acts,#eli .acts')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'sticky'); b = a.length ? [...a[a.length - 1].querySelectorAll('button')] : []; }
          return b.map(e => { const q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2, h = q.top >= 0 && q.bottom <= innerHeight + 1 ? document.elementFromPoint(x, y) : null; return { t: e.textContent.trim().slice(0, 18), in: !!h && (h === e || e.contains(h)) }; }); }, sel || '');
        if (SHOTS) await p.screenshot({ path: `${SHOTS}/pf-${name.replace(/[ ,]+/g, '_')}-${tag}.png` }); ok(`${tag}: ${name}`, r.length && r.every(x => x.in), r.length ? r.filter(x => !x.in).map(x => x.t).join(' | ') : 'no button found');
      }
      await c.close();
    }
    ok('no JS errors', errs.length === 0, [...new Set(errs)].join(' | ').slice(0, 600));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
