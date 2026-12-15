import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-ignore plain ESM script
import { flatten, build } from '../scripts/build-tokens.mjs';

const json = JSON.parse(readFileSync('design/tokens.json', 'utf8'));
describe('design tokens', () => {
  const flat = flatten(json) as { path: string[]; value: string; type: string }[];
  it('every token has a value and a type, and paths are unique', () => {
    expect(flat.length).toBeGreaterThan(30);
    expect(flat.every(t => t.value && t.type)).toBe(true);
    expect(new Set(flat.map(t => t.path.join('.'))).size).toBe(flat.length);
  });
  it('colors are 6-digit hex values', () => {
    for (const t of flat.filter(t => t.type === 'color')) expect(t.value).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('the committed dist files equal a fresh build (run `node scripts/build-tokens.mjs` after editing tokens.json)', () => {
    const b = build(json);
    expect(readFileSync('design/dist/tokens.css', 'utf8')).toBe(b.css);
    expect(readFileSync('design/dist/tokens.tokens-studio.json', 'utf8')).toBe(b.studio);
  });
  it('CSS variables use the --vcz- prefix and carry the gold used by the game today', () => {
    const css = build(json).css;
    expect(css).toContain('--vcz-color-gold-400: #ffd54a;');
    expect(css).toContain('--vcz-font-ui: Kanit, sans-serif;');
  });
  it('nothing in the live game pages was switched to tokens (workflow prep must not touch play.html)', () => {
    expect(readFileSync('public/play.html', 'utf8')).not.toContain('--vcz-color');
  });
});
