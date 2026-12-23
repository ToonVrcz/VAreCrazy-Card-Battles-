import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/play.html', import.meta.url), 'utf8');
const fn = (name: string) => {
  const i = html.indexOf(`function ${name}(`);
  if (i < 0) return '';
  const rest = html.slice(i + 1);
  const m = rest.search(/\n(async )?function |\n\/\* tourney-end \*\//);
  return html.slice(i, m < 0 ? undefined : i + 1 + m);
};

describe('play.html tournament pages (Task 12)', () => {
  it('has the page functions', () => {
    for (const n of ['tourneyList', 'tourneyView', 'bracketHtml', 'tourneyAction']) expect(fn(n), n).not.toBe('');
  });
  it('is hidden unless the flag/preview turns it on', () => {
    expect(html).toContain('body:not(.tourneyon) [data-tourney]{display:none!important}');
    expect(html).toContain('x-tournament-preview');
    expect(html).toContain('vcz_tourney_on');
    expect(html).toMatch(/toggle\('tourneyon'/);
  });
  it('ranking page has the tournament entrance and the hall', () => {
    expect((html.match(/data-tourney/g) || []).length).toBeGreaterThanOrEqual(2);
  });
  it('every ${} interpolation in tournament functions is esc()/number/literal', () => {
    for (const n of ['tourneyList', 'tourneyView', 'bracketHtml', 'tourneyAction']) {
      const src = fn(n);
      for (const m of src.matchAll(/\$\{([^}]*)\}/g)) {
        const e = m[1].trim();
        expect(/^esc\(/.test(e) || /^(\+|Number\(|\(\+)/.test(e) || /^['"]/.test(e) || /^[a-zA-Z]*(Cls|Num|Id)\b/.test(e) || /^\w+\s*\?\s*['"`]/.test(e), `${n}: \${${e}}`).toBe(true);
      }
    }
  });
  it('spectating uses the existing spectateRoom', () => {
    expect(fn('tnCell')).toContain('spectateRoom(');
    expect(fn('tnLive')).toContain('spectateRoom(');   // finished players get a list of live matches to watch
    expect(fn('tourneyView')).toContain('tnLive(');
  });

  describe('prep screen, bar and warnings (Task 13)', () => {
    it('prep screen puts Ready and Edit deck before the deck list (first screenful)', () => {
      const src = fn('tourneyPrep');
      expect(src).not.toBe('');
      const ready = src.indexOf('tnReadyBtn'), edit = src.indexOf('tnEditBtn'), list = src.indexOf('tnDeckPick(');
      expect(ready).toBeGreaterThan(-1); expect(edit).toBeGreaterThan(-1); expect(list).toBeGreaterThan(-1);
      expect(ready).toBeLessThan(list); expect(edit).toBeLessThan(list);
    });
    it('the sticky bar is mounted on document.body (every page, both orientations) and shifts content', () => {
      expect(fn('tourneyBar')).toContain('document.body');
      expect(html).toContain('#tnbar{position:fixed;top:0');
      expect(html).toContain('body.tnbaron{padding-top');
    });
    it('warning banner says what is missing', () => {
      expect(html).toContain('ยังไม่ได้กด Ready');
      expect(html).toContain('เด็คยังไม่ผ่านกติกา');
      const w = fn('warnOnce');
      expect(w).toContain('navigator.vibrate'); expect(w).toContain('tnBeep');
      expect(html).toMatch(/vcz_tn_mute/);
    });
    it('warnings use the shared engine steps and fire once per step', () => {
      const src = fn('tnWarnCheck');
      expect(src).toContain('dueStep'); expect(src).toContain('warnOnce(');
    });
    it('no inline event-handler strings in the tournament code', () => {
      const all = ['tourneyPrep', 'tourneyBar', 'warnOnce', 'tnWarnCheck', 'tnDeckPick'].map(fn).join('\n');
      expect(all).not.toMatch(/\bon(click|change|input)\s*=\s*["'`]/);
    });
    it('hands over to the room using code/token/seat and the deck editor returns to the prep screen', () => {
      expect(fn('tnEnterRoom')).toMatch(/ON=\{code:/);
      expect(html).toContain('tnDeckBack()');
    });
  });

  describe('admin page (Task 14)', () => {
    const admin = readFileSync(new URL('../public/admin.html', import.meta.url), 'utf8');
    const afn = (name: string) => {
      const i = admin.indexOf(`function ${name}(`);
      if (i < 0) return '';
      const rest = admin.slice(i + 1), m = rest.search(/\n(async )?function /);
      return admin.slice(i, m < 0 ? undefined : i + 1 + m);
    };
    const names = ['tournamentPage', 'tournamentDetail', 'tdForm', 'tdLive'];
    it('sidebar contains the Tournament item for super admins', () => {
      expect(admin).toMatch(/\['tourn','tourn','🏆 Tournament',tournamentPage\]/);
    });
    it('page functions exist and use the admin routes', () => {
      for (const n of names) expect(afn(n), n).not.toBe('');
      const all = names.map(afn).join('\n');
      for (const r of ['/admin/tournaments', '/admin/tournament-flag', '/admin/tournament-matches/', "'/open'", "'/start'", "'/cancel'", "'/dq'", "'/remove'", '/live', '/entries']) expect(all, r).toContain(r.replace(/'/g, ''));
    });
    it('form has all nine sizes, level choices, prizes, banned picker by card name, evo max and the two windows', () => {
      const f = afn('tdForm') + admin.slice(admin.indexOf('const TSZ'), admin.indexOf('const TSZ') + 200);
      expect(f).toContain('[4,6,8,10,12,16,18,24,32]'); expect(f).toContain('[15,40,70,99]');
      for (const k of ['first', 'second', 'semi', 'participation', 'prepSeconds', 'betweenGameSeconds', 'maxEvoCards', 'banned', 'turnSec']) expect(f, k).toContain(k);
      expect(f).toMatch(/\.name/);   // the picker shows card names
    });
    it('live panel: 3 s refresh, +1 / +3 minute buttons, set result, not-ready names', () => {
      const l = afn('tdLive') + afn('tournamentDetail');
      expect(l).toContain('3000'); expect(l).toContain('+1 นาที'); expect(l).toContain('+3 นาที'); expect(l).toContain('/result'); expect(l).toContain('notReady');
    });
    it('every interpolation in the tournament admin functions goes through esc()', () => {
      for (const n of names) for (const m of afn(n).matchAll(/\$\{([^}]*)\}/g)) expect(/^esc\(/.test(m[1].trim()), `${n}: \${${m[1]}}`).toBe(true);
    });
  });
});

describe('friendly room: two-sided bracket (owner 2026-12-23)', () => {
  it('friendly rooms draw the two-sided tree, official events keep the round columns', () => {
    expect(fn('bracketHtml')).toContain("t.kind==='friendly')return tnTree(d)");
    expect(fn('tnTree')).toContain('tnCell(');
    expect(fn('tnTree')).not.toContain('innerHTML');
  });
  it('the host can start with 4 or more ready players, the room does not have to be full', () => {
    expect(fn('tourneyAction')).toContain('pl.length>=4&&rdy===pl.length');
    expect(html).not.toContain('เจ้าของห้องกดเริ่มเมื่อห้องเต็ม');
  });
  it('uses the arena background', () => {
    expect(html).toContain("url(/assets/tournament/arena-bg.webp)");
  });
});

describe('friendly room: bots (owner 2026-12-23)', () => {
  it('the host can add a bot with a level, fill the room and remove a bot', () => {
    expect(fn('tnBotBar')).toContain("'bot-add'");
    expect(fn('tnBotBar')).toContain('fill:true');
    for (const v of ['random', 'easy', 'normal', 'hard']) expect(fn('tnBotBar')).toContain(`'${v}'`);
    expect(fn('tnSlots')).toContain("'bot-remove'");
    expect(fn('tnSlots')).not.toContain('innerHTML');
  });
});

describe('friendly room: card prizes (owner 2026-12-23)', () => {
  it('shows the prizes and lets the host pick and save them, without innerHTML', () => {
    expect(fn('tnPrizeBox')).toContain("'/prize-cards'");
    expect(fn('tnPrizeBox')).toContain("'prizes'");
    expect(fn('tnPrizeBox')).toContain('refreshMe()');
    expect(fn('tnPrizeBox')).not.toContain('innerHTML');
    expect(html).toContain('prize_escrow:');
  });
  it('a room with prizes offers no bots', () => {
    expect(fn('tnSlots')).toContain('!(d.cardPrizes||[]).length');
  });
});

describe('tournament arena (owner 2026-12-23)', () => {
  const css = readFileSync(new URL('../assets/tournament/arena.css', import.meta.url), 'utf8');
  it('the room and bracket parts are built from data with safe DOM calls', () => {
    for (const n of ['tnSlots', 'tnBanner', 'tnInfo', 'tnCell', 'tnTree', 'tnChampion', 'bracketHtml']) {
      expect(fn(n), n).not.toBe('');
      expect(fn(n), n).not.toContain('innerHTML');
    }
  });
  it('the styles are a separate file and no mockup picture is used as the screen', () => {
    expect(html).toContain('/assets/tournament/arena.css');
    for (const cls of ['.ta-slot', '.ta-m', '.ta-champ', '.ta-win', '.ta-zoom']) expect(css, cls).toContain(cls);
    expect([...css.matchAll(/url\(([^)]*)\)/g)].map(m => m[1]).every(u => /\/banner-[ab]\.webp$/.test(u))).toBe(true);   // only the owner's banner art
  });
  it('a finished room shows the champion with a way back', () => {
    expect(fn('tnChampion')).toContain('tourneyList()');
    expect(fn('tourneyView')).toContain('tnChampion(d)');
  });
});

describe('match page (owner 2026-12-23)', () => {
  it('competitors are moved to their two-player page once per game', () => {
    expect(fn('tourneyView')).toContain('TNSEEN');
    expect(fn('tourneyPrep')).toContain('tnVs(');
  });
  it('anyone can open a pair from the bracket, and watch it while it is being played', () => {
    expect(fn('tnCell')).toContain('tnMatch(');
    expect(fn('tnMatch')).toContain('tnVs(');
    expect(fn('tnMatch')).toContain('spectateRoom(');
    expect(fn('tnMatch')).not.toContain('innerHTML');
  });
  it('leaving a tournament match comes back to the tournament', () => {
    expect(fn('spectateRoom')).toContain('tn:');
    expect(fn('leaveRoom')).toContain('tourneyView(');
  });
});

describe('hub and entrance styles (lost once on 2026-12-23)', () => {
  it('keeps the styles of the entrance button, the hub and the season hall', () => {
    for (const sel of ['.tn-enter{', '.tn-enter .tx{', '#tnv .tn-hub{', '#tnv .tn-hero{', '#tnv .tn-nav{', '#tnv .tn-main{', '#tnv .tn-pn{', '#tnv .tn-room{', '#tnv .tn-hall{', '.hl-pd{', '.tn-halltt{'])
      expect(html, sel).toContain('\n' + sel);
  });
});

describe("owner's banner art (2026-12-23)", () => {
  const css = readFileSync(new URL('../assets/tournament/arena.css', import.meta.url), 'utf8');
  it('entrance, hub and room use the two pictures, the taller one on portrait phones', () => {
    for (const src of [html, css]) for (const f of ['banner-a.webp', 'banner-b.webp']) expect(src, f).toContain('/assets/tournament/' + f);
    for (const f of ['banner-a.webp', 'banner-b.webp']) expect(readFileSync(new URL('../assets/tournament/' + f, import.meta.url)).length).toBeLessThan(200_000);
  });
});

describe('ban picker (owner 2026-12-23: cards to choose from, not only a search box)', () => {
  it('shows card pictures and toggles them, with safe DOM calls', () => {
    expect(fn('tnBanPage')).toContain('for(const c of hit)grid.append(tile(c))');
    expect(fn('tnBanPage')).not.toContain('innerHTML');
    expect(fn('tnBanPick')).toContain('tnBanPage(');
  });
});
