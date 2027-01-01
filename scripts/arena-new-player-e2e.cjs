// Local-only: a brand new player while ลานประลอง is ON sees only the arena, builds a deck, buys a card, waits for PvP, sits the exam or says they are ready.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const PORT = process.env.PORT || 8815, BASE = `http://127.0.0.1:${PORT}`, SHOTS = process.env.SHOTS; const out = [];
const ok = (n, p, i = '') => { out.push(!!p); console.log((p ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
(async () => {
  const srv = spawn('npx', ['tsx', 'scripts/playtest-server.ts'], { env: { ...process.env, PORT: String(PORT), E2E_ARENA: 'open' }, stdio: ['ignore', 'pipe', 'ignore'], detached: true });
  const stop = () => { try { process.kill(-srv.pid); } catch (e) {} };
  await new Promise((res, rej) => { srv.stdout.on('data', d => /READY/.test(String(d)) && res()); srv.on('exit', c => rej(new Error('exit ' + c))); setTimeout(() => rej(new Error('timeout')), 90000); });
  const br = await chromium.launch(), errs = [];
  try {
    for (const [tag, width, height] of [['land', 844, 390], ['port', 390, 844], ['pc', 1920, 1080]]) {
      const c = await br.newContext({ viewport: { width, height } });
      await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} });
      const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(tag + ': ' + e.message));
      const shot = async n => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${tag}.png` }); };
      const PB = tag === 'port' ? '#pvb' : '#lb', toArena = async () => { await p.click(PB); await p.click('.psh [data-arena]'); };
      await p.goto(BASE + '/play'); await p.waitForFunction(() => document.body.classList.contains('arenalock'));
      await p.waitForSelector('#wdr'); ok(tag + ': a brand new player is asked to draw on arrival', await p.locator('#gsk').isVisible()); await p.click('#gsk'); await p.waitForSelector(PB);
      const grey = s => p.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).filter.includes('grayscale'); }, s);
      await shot('n0-lobby'); await p.click(PB); await p.waitForSelector('.psh');
      ok(tag + ': the normal lobby, closed modes greyed, ลานประลอง open', await grey('#pspvp') && await grey('#psbot') && !(await grey('.psh [data-arena]')) && !(await grey('#psdk'))); await shot('n0-sheet');
      ok(tag + ': the mode page says how to open the closed modes', await p.locator('.psh .arexam').isVisible() && /สอบเข้าสมรภูมิ/.test(await p.innerText('.psh .arexam')));
      const bg = q => p.evaluate(q => getComputedStyle(document.querySelector(q)).backgroundImage, q), fit = tag === 'port' ? 'war-exam-wide' : 'war-exam-tall';
      ok(tag + ': the exam card carries the war picture, the arena card keeps its own', (await bg('.psh .arexam')).includes(fit) && (await bg('.psh .md-ar')).includes('arena-card'));
      await p.evaluate(() => { document.body.classList.add('storyon'); closeM(); return eventsPage(); }); await p.waitForSelector('.evfs [data-evgo="story"]');
      const modes = ['story', 'bots', 'rank'], seen = [];
      for (const k of modes) if (!(await grey(`.evfs [data-evgo="${k}"]`))) seen.push(k);
      ok(tag + ': the events page shows the closed modes greyed', seen.length === 0, seen.join());
      const leaked = [];
      for (const k of modes) { await p.evaluate(() => { closeM(); return eventsPage(); }); await p.click(`.evfs [data-evgo="${k}"]`, { force: true }); await p.waitForTimeout(500); if ((await p.locator('#arok, #app .bar').count()) || !(await p.locator('.evfs').count())) leaked.push(k); }
      ok(tag + ': before drawing no events card leaves the page or opens the draw screen', leaked.length === 0, leaked.join());
      await p.evaluate(() => { closeM(); lobby(); }); await p.click(PB); await p.waitForSelector('.psh');
      ok(tag + ': before drawing the exam card is black and white and says to draw first', await grey('.psh .arexam') && /สุ่มคู่หู/.test(await p.innerText('.psh .arexam')));
      await p.click('.psh .arexam', { force: true }); await p.waitForTimeout(600);
      ok(tag + ': before drawing the exam card goes nowhere', (await p.locator('.psh').count()) === 1 && (await p.locator('#arok').count()) === 0 && (await p.locator('#app .bar').count()) === 0);
      await p.click('#psbot', { force: true }); await p.waitForTimeout(800);
      ok(tag + ': before drawing a closed mode only says why: the draw screen waits for the arena button', (await p.locator('#arok').count()) === 0 && (await p.locator('#app .bar').count()) === 0 && (await p.locator('.psh').count()) === 1);
      if (!(await p.locator('#arok').count())) await p.click('.psh [data-arena]');
      await p.waitForSelector('#arok'); await p.waitForTimeout(600); await shot('n1-first');
      ok(tag + ': the arena page keeps its own background', !(await p.evaluate(() => getComputedStyle(document.querySelector('#md')).backgroundImage)).includes('war-exam'));
      ok(tag + ': the first screen tells where the exam will be', /สอบเข้าสมรภูมิ/.test(await p.innerText('#md'))); await p.click('#arok'); await p.locator('#arpk .artl').first().click(); await p.click('#arin'); await p.waitForSelector('#argo'); await shot('n1-home');
      ok(tag + ': arena, PvP, deck, shop and exam are offered, the skip button is not here', (await p.locator('#argo,#arpvp,#ardk,#arsh,#arex').count()) === 5 && (await p.locator('#arrd').count()) === 0);
      ok(tag + ': the exam button is seen without scrolling, above the modes', await p.evaluate(() => { const x = document.querySelector('#arex').getBoundingClientRect(), m = document.querySelector('.armodes').getBoundingClientRect(); return x.bottom <= innerHeight && x.top < m.top; }));
      ok(tag + ': the exam block on the arena page shows the war picture', (await p.evaluate(() => getComputedStyle(document.querySelector('.arwar')).backgroundImage)).includes('war-exam-wide'));
      // drawn: Online PvP is open to a new player (owner 2026-12-29)
      await p.evaluate(() => { closeM(); lobby(); }); await p.click(PB); await p.waitForSelector('.psh');
      ok(tag + ': after drawing Online PvP is open, Story and bots stay closed', !(await grey('#pspvp')) && (await grey('#psbot')));
      await p.click('#pspvp', { force: true }); await p.click('#psq', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(1500);
      // PvP of a new player uses the arena rules (owner 2026-12-29): the short guide first, then the arena queue; never a war room
      if (await p.locator('.gdf, .gdf .g').count()) await p.evaluate(() => { localStorage.setItem('vcz_arena_guide', '1'); gdClose(); return arMatch(); }); await p.waitForSelector('#arbot', { timeout: 8000 }).catch(() => {});
      ok(tag + ': a new player waits for an arena opponent with the cards they own', (await p.locator('#arbot').count()) === 1 && await p.evaluate(() => !ON), await p.evaluate(() => (document.querySelector('#md').innerText || '').slice(0, 120)));
      if (await p.locator('#arno').count()) { await p.click('#arno'); await p.waitForSelector('#argo'); }
      await p.evaluate(async () => { try { await OA('/' + ON.code + '/leave', { method: 'POST' }); } catch (e) {} clearRoom(); closeM(); lobby(); }); await toArena(); await p.waitForSelector('#arpvp');
      await p.click('#ardk'); await p.waitForSelector('#arcnt'); await p.waitForTimeout(400); await shot('n2-deck');
      ok(tag + ': cards are visible without scrolling', await p.evaluate(() => { const c = document.querySelector('#dl .dcg img'); return c.getBoundingClientRect().top < innerHeight - 40; }), await p.evaluate(() => String(Math.round(document.querySelector('#dl .dcg img').getBoundingClientRect().top))));
      ok(tag + ': the war deck editor with the partner on top and a full deck', /^39\/39/.test(await p.innerText('#arcnt')) && (await p.locator('.ardh img').count()) === 1 && (await p.locator('#arsave').isEnabled()), await p.innerText('#arcnt'));
      ok(tag + ': cards the arena cannot use are greyed and cannot be added', await p.evaluate(() => { const x = document.querySelector('#dl .dcg.arx'); return !!x && x.querySelector('[data-p]').disabled; }));
      await p.locator('#dl .dcg:not(.lk) [data-m]').first().click(); ok(tag + ': taking a card out blocks saving', /^38\/39/.test(await p.innerText('#arcnt')) && (await p.locator('#arsave').isDisabled()), await p.innerText('#arcnt'));
      await p.click('#dau'); await p.click('#arsave'); await p.waitForSelector('#argo');
      await p.click('#arsh'); await p.waitForSelector('.pk'); await shot('n3-shop'); ok(tag + ': the normal shop opens on the draws', true);
      await p.evaluate(() => { SHCAT = 'cards'; shop(40); }); await p.waitForSelector('.shc'); await shot('n3-cards');
      ok(tag + ': shop cards for the war are greyed', await p.evaluate(() => [...document.querySelectorAll('.shc')].every(e => e.classList.contains('arx') && e.querySelector('.shbuy').disabled)));
      await p.evaluate(() => { closeM(); collection('e40'); }); await p.waitForSelector('.cgrid [data-cd]');
      ok(tag + ': war cards in the collection are greyed', await p.evaluate(() => { const a = [...document.querySelectorAll('.cgrid [data-cd]')]; return a.length > 0 && a.every(e => e.classList.contains('arx')); }));
      await p.evaluate(() => { closeM(); lobby(); }); await toArena(); await p.waitForSelector('#arpvp');
      await p.click('#arpvp'); await p.waitForSelector('#arbot'); await shot('n4-wait');
      ok(tag + ': PvP waits for an opponent', true); await p.click('#arno'); await p.waitForSelector('#argo');
      await p.click('#argo'); await p.waitForSelector('#ptn'); ok(tag + ': a bot battle starts with the saved deck', true);
      await p.evaluate(() => OA('/' + ON.code + '/leave', { method: 'POST' }).then(() => pollNow())); await p.waitForSelector('#aragain');
      await p.click('#arhome');
      await p.waitForSelector('#arex'); await p.click('[data-back="lobby"]'); await p.waitForSelector(PB); await p.click(PB); await p.waitForSelector('.psh .arexam');
      ok(tag + ': after drawing the exam card is in colour', !(await grey('.psh .arexam')) && !/สุ่มคู่หู/.test(await p.innerText('.psh .arexam')));
      await p.click('.psh .arexam'); await p.waitForSelector('.exrow', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(6000); await shot('e1-exam');
      ok(tag + ': the exam card opens the exam itself with 9 lessons, not the arena page', (await p.locator('.exrow').count()) === 9 && (await p.locator('.psh, #argo').count()) === 0);
      ok(tag + ': the skip button is at the very bottom of the exam page', await p.evaluate(() => { const b = document.querySelector('#arrd'); return !!b && b === [...document.querySelectorAll('.arbox button')].pop() && b.getBoundingClientRect().top >= document.querySelector('.exnow').getBoundingClientRect().bottom - 2; }));
      await p.locator('#arrd').click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400);
      ok(tag + ': it asks before skipping', /เข้าสมรภูมิเลยหรือไม่/.test(await p.innerText('body')));
      await p.locator('button', { hasText: /ยกเลิก|ไม่/ }).last().click({ timeout: 4000 }).catch(() => {});
      ok(tag + ': the fight waits until the lesson is taught', (await p.locator('#exfight').isDisabled()) && (await p.locator('#exlearn').isEnabled()));
      // learn: the tutorial chapters of lesson 1 lead back to the exam
      await p.click('#exlearn'); await p.waitForSelector('.exnote');
      ok(tag + ': the lesson starts with its short notes', /ใช้สกิล/.test(await p.innerText('#md')));
      await p.click('#exok'); await p.waitForSelector('#tut');
      for (let i = 0; i < 12 && (await p.locator('#tut .tutr button', { hasText: /บทต่อไป|กลับไปสอบ/ }).count()) === 0; i++) { await p.locator('#tut .tutr button.g').first().click(); await p.waitForTimeout(250); }
      ok(tag + ': a taught chapter goes on to the next chapter of the same lesson', (await p.locator('#tut .tutr button', { hasText: 'บทต่อไป' }).count()) === 1);
      await p.evaluate(() => { TUT.stop(); localStorage.setItem('vcz_tutc', JSON.stringify([0, 1, 2, 3])); examPage(); }); await p.waitForSelector('.exrow');
      ok(tag + ': once taught the fight opens', await p.locator('#exfight').isEnabled());
      await p.click('#exfight'); await p.waitForFunction(() => !!G && G.exam === 1);
      ok(tag + ': the fight is a game against the easy bot with the goal shown', await p.evaluate(() => GLV === 'easy' && G.players[0].hand.some(c => c.type === 'character')) && /เป้าหมาย/.test(await p.innerText('#exgoal')));
      await p.waitForTimeout(4000); await shot('e2-fight');
      ok(tag + ': the goal line covers no card and no button', await p.evaluate(() => { const g = document.querySelector('#exgoal').getBoundingClientRect(), hit = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top; }; return ![...document.querySelectorAll('#app button, #app .hand .c')].some(hit); }));
      await p.evaluate(() => { G.winner = 0; G.exUsed = false; G.events = []; render(); }); await p.waitForSelector('#exback');
      ok(tag + ': winning without using the card does not pass', /ยังไม่ผ่าน/.test(await p.innerText('#md'))); 
      await p.click('#exback'); await p.waitForSelector('.exrow');
      // every lesson deals its card and starts without errors
      const dealt = await p.evaluate(async () => { const bad = []; for (let n = 1; n <= 9; n++) { await startExam(n); const u = VCZE.exam.LESSONS[n - 1].use, h = G.players[0].hand; const has = !u || u === 'team' || h.some(c => u === 'character' ? c.type === 'character' : u === 'evolution' || u === 'fusion' ? c.type === u : (G.examNames || []).includes(c.name)); if (G.exam !== n || !has) bad.push(n); clearRoom(); G = null; document.body.classList.remove('ingame'); } return bad; });
      ok(tag + ': all 9 lessons deal their card', dealt.length === 0, dealt.join());
      await p.evaluate(() => examPage()); await p.waitForSelector('#exfight');
      await p.click('#exfight'); await p.waitForFunction(() => !!G && G.exam === 1);
      await p.evaluate(() => { G.winner = 0; G.exUsed = true; render(); }); await p.waitForSelector('#exback');
      await p.click('#exback'); await p.waitForSelector('.exrow');
      ok(tag + ': passing a lesson moves on to the next', /บท 2/.test(await p.innerText('.exrow.now')) && (await p.locator('.exrow.ok').count()) === 1);
      // the last lesson makes a warrior
      await p.evaluate(() => { localStorage.setItem('vcz_exam', JSON.stringify({ done: 7 })); examPage(); }); await p.waitForSelector('#exfight');
      ok(tag + ': the Synergy lesson is taught from its notes alone', await p.locator('#exfight').isDisabled());
      await p.click('#exlearn'); await p.waitForSelector('.exnote'); ok(tag + ': it explains Synergy and Story', /Synergy/.test(await p.innerText('#md')) && /Story/.test(await p.innerText('#md'))); await shot('e3-notes');
      await p.click('#exok'); await p.waitForSelector('#exfight'); await p.click('#exfight'); await p.waitForFunction(() => !!G && G.exam === 8);
      ok(tag + ': the Synergy game has teams and story pairs switched on', await p.evaluate(() => Object.keys(G.cfg.synergy.groups).length > 0 && (G.story || []).length > 0));
      await p.evaluate(() => { G.winner = 0; G.exUsed = true; render(); }); await p.waitForSelector('#exback'); await p.click('#exback'); await p.waitForSelector('#exlearn');
      await p.click('#exlearn'); await p.click('#exok'); await p.waitForSelector('#exfight');
      await p.click('#exfight'); await p.waitForFunction(() => !!G && G.exam === 9);
      await p.evaluate(() => { G.winner = 0; render(); }); await p.waitForSelector('#exback'); await shot('n5-pass');
      ok(tag + ': passing the last exam says so', /สอบผ่าน/.test(await p.innerText('#md')));
      await p.click('#exback'); await p.waitForSelector('#argo'); ok(tag + ': a warrior has no exam left', (await p.locator('#arex').count()) === 0);
      await p.click('[data-back="lobby"]'); await p.waitForSelector(PB); await p.click(PB); await p.waitForSelector('.psh'); await shot('n6-lobby');
      await p.evaluate(() => { closeM(); collection(); }); await p.waitForSelector('.cgrid [data-cd]'); await p.waitForTimeout(300);
      const free = await p.evaluate(() => ({ badges: [...document.querySelectorAll('.cgrid .bd')].filter(b => /ฟรี/.test(b.textContent)).length, text: /ใช้ได้ฟรี/.test(document.querySelector('#md').innerText) }));
      ok(tag + ': even as a warrior nothing is called free: only what was farmed is owned', free.badges === 0 && !free.text, JSON.stringify(free));
      await p.evaluate(() => { closeM(); deckEditor({ id: null, name: 'x', cards: [], evo: [] }); }); await p.waitForSelector('#dl .dcg');
      ok(tag + ': the war deck editor blocks cards not owned', await p.evaluate(() => [...document.querySelectorAll('#dl .dcg')].filter(e => { const id = e.dataset.id; return !(ME.inv[id] > 0); }).every(e => e.classList.contains('lk') && e.querySelector('[data-p]').disabled)));
      await p.evaluate(() => { closeM(); lobby(); }); await p.click(PB); await p.waitForSelector('.psh');
      ok(tag + ': and every mode is open again', !(await grey('#pspvp')) && !(await grey('#psbot')) && (await p.evaluate(() => !document.body.classList.contains('arenalock'))));
      await c.close();
    }
    {
      const two = [];
      for (let i = 0; i < 2; i++) {
        const c = await br.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); } catch (e) {} });
        const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push('pair: ' + e.message));
        await p.goto(BASE + '/play'); await p.waitForSelector('#gsk'); await p.click('#gsk');
        await p.click('#pvb'); await p.click('.psh [data-arena]'); await p.click('#arok'); await p.locator('#arpk .artl').first().click(); await p.click('#arin'); await p.waitForSelector('#argo'); two.push(p);
      }
      // full-rules PvP needs the exam or "ready" (checked on the server)
      for (const p of two) { await p.evaluate(async () => { await API('/arena/ready', { method: 'POST', body: '{}' }); await refreshMe(); closeM(); return quickMatch(); }); await p.waitForTimeout(800); }
      await two[1].click('#rrd'); await two[0].waitForSelector('#rst:not([disabled])', { timeout: 20000 }).catch(() => {}); await two[0].click('#rst');
      for (const p of two) await p.waitForFunction(() => document.body.classList.contains('ingame'), null, { timeout: 25000 }).catch(() => {});
      await two[0].waitForTimeout(3000);
      const hands = await Promise.all(two.map(p => p.evaluate(() => document.querySelectorAll('#app .hand > *').length)));
      ok('two new players are matched and start a game with their own cards', (await Promise.all(two.map(p => p.evaluate(() => document.body.classList.contains('ingame') && !!G && G.players[0].hand.length >= 5)))).every(Boolean), hands.join('/'));
    }
    { // a first visit on a slow phone: the partner grid must never flash before the game knows the account is new
      const c = await br.newContext({ viewport: { width: 393, height: 760 } }); await c.addInitScript(() => { try { localStorage.setItem('vcz_portrait', '1'); localStorage.setItem('vcz_arena_guide', '1'); window.__wel = 0; new MutationObserver(() => { if (document.querySelector('#md .wel:not(.arw)')) window.__wel++; }).observe(document, { childList: true, subtree: true }); } catch (e) {} });
      const p = await c.newPage(); p.on('pageerror', e => errs.push('slow: ' + e.message));
      await p.route('**/api/**', async r => { await new Promise(x => setTimeout(x, 3000)); await r.continue().catch(() => {}); });
      await p.goto(BASE + '/play?splash=1'); await p.waitForSelector('#spg'); await p.click('#spg', { force: true }); await p.waitForTimeout(14000);
      ok('a new player on a slow connection never sees the partner grid', (await p.evaluate(() => window.__wel)) === 0 && (await p.evaluate(() => document.body.classList.contains('arenalock'))));
      await c.close();
    }
    ok('no JS errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  } catch (e) { console.log('CRASH', e.message.slice(0, 500)); out.push(false); } finally { await br.close(); stop(); }
  console.log(out.filter(Boolean).length + '/' + out.length); process.exit(out.every(Boolean) ? 0 : 1);
})();
