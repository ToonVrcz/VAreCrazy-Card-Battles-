// Owner 2026-12-23: after an online game, closing the app without the exit button left the old result screen on return.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/play.html', import.meta.url), 'utf8');
describe('leaving the app on an online result screen', () => {
  it('counts as pressing exit when the player comes back, only for a result already seen', () => {
    expect(html).toContain('const overExit=()=>ON&&!ON.campaign&&G&&G.winner!==null');
    expect(html).toMatch(/if\(document\.hidden\)\{GOSEEN=!!overExit\(\);return\}const b=GOSEEN&&overExit\(\);GOSEEN=false;if\(b\)b\.click\(\)/);
  });
});
