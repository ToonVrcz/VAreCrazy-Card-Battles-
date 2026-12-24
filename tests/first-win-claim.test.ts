// The result screen is redrawn several times after a bot game ends: the welcome reward must be asked for once and its line must stay.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('public/play.html', 'utf8');
const code = html.slice(html.indexOf('/* One-time welcome reward'), html.indexOf('function nxsHtml'));

function screen() {
  let line = false, calls = 0; const store: Record<string, string> = {};
  const ctx = vm.createContext({
    BKEY: 'b1', ME: { points: 500 }, track() {}, esc: String,
    localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } },
    API: async () => { calls++; await new Promise(r => setTimeout(r, 5)); return { points: 50 }; },
    document: { querySelector: (s: string) => s === '#fwl' ? (line ? {} : null) : { insertAdjacentHTML() { line = true; } } },
  });
  vm.runInContext(code, ctx);
  return { draw: () => vm.runInContext('firstWinClaim()', ctx) as Promise<void>, redraw: () => { line = false; }, get calls() { return calls; }, get line() { return line; }, ctx };
}
const settle = () => new Promise(r => setTimeout(r, 30));

describe('first win reward on the result screen', () => {
  it('asks the server once when the screen is drawn again while the request is running', async () => {
    const s = screen(); s.draw(); s.redraw(); s.draw(); await settle();
    expect(s.calls).toBe(1); expect(s.line).toBe(true); expect((s.ctx as any).ME.points).toBe(550);
  });
  it('keeps the reward line when the same result screen is redrawn later', async () => {
    const s = screen(); s.draw(); await settle(); s.redraw(); s.draw(); await settle();
    expect(s.calls).toBe(1); expect(s.line).toBe(true);
  });
  it('does not show the line on a later game', async () => {
    const s = screen(); s.draw(); await settle(); s.redraw(); (s.ctx as any).BKEY = 'b2'; s.draw(); await settle();
    expect(s.line).toBe(false);
  });
});
