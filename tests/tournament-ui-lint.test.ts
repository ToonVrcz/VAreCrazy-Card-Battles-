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
  it('lobby has a tournament button in every layout', () => {
    expect((html.match(/data-tourney/g) || []).length).toBeGreaterThanOrEqual(3);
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
    expect(fn('bracketHtml') + fn('tourneyView')).toContain('spectateRoom(');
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
});
