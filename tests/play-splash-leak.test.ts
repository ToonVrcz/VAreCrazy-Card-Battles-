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
