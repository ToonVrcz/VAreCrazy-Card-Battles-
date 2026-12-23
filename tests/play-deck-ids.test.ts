import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Regression (2026-12-22): create room / quick match / join sent [null x40] because ids were mapped with c=>c.id.
describe('play.html sends deck ids as strings', () => {
  const html = readFileSync('public/play.html', 'utf8');
  it('never maps myIds() (already ids) through c=>c.id', () => {
    expect(html).not.toMatch(/\(myIds\(\)\|\|\(fbWarn\(\),starterDeck\(\)\)\)\.map\(c=>c\.id\)/);
  });
  it('room create, quick match, join and tournament use deckIdsOrStarter()', () => {
    expect((html.match(/deck:deckIdsOrStarter\(\)/g) ?? []).length).toBe(4);
  });
});
