import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
const html = readFileSync('public/play.html', 'utf8');
describe('game over shows one popup only', () => {
  it('clears stray popups when the result box opens', () => {
    expect(html).toMatch(/if\(G\.winner!==null\)\{endClear\(\);/);
    expect(html).toMatch(/function endClear\(\)\{RTK\+\+;clearTimeout\(POPT\);\['bigpop','lft'\]/);
  });
  it('blocks new popups after the game ended', () => {
    expect(html).toMatch(/function showPop\(pop\)\{if\(!pop\.length\|\|ENDED\(\)\)return;/);
    expect(html).toMatch(/function resPop\(b\)\{[^\n]*ENDED\(\)\)return;/);
    expect(html).toMatch(/function abilityFx\(e\)\{if\(RMO\(\)\|\|!G\|\|ENDED\(\)\)return;/);
  });
});
