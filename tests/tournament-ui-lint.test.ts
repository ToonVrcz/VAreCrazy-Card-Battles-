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
});
