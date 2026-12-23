// Owner 2026-12-24: in a tournament match the home screen suddenly covered the game. The start screen's "tap to open home" stayed
// on #md after something else (the tournament) replaced it, so the next tap on any match popup opened the home screen.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/play.html', import.meta.url), 'utf8');
describe('start screen', () => {
  it('only opens the home screen while the start screen is really showing', () => {
    expect(html).toContain("const end=()=>{if(d)return;d=true;m.onclick=null;if(m.classList.contains('splash'))go()};m.onclick=end;");
  });
});

describe('themed Fusion result card', () => {
  it('is drawn with the stats of the card in play, not as a card without stats', () => {
    expect(html).toContain('const defOf=c=>{const d=BY[c.id]||c;return d.hp==null&&c.hp!=null?{...d,hp:c.hp,atk:c.atk,def:c.def}:d};');
    expect(html).toContain('function view(c,extra={}){const d=defOf(c);');
  });
});
