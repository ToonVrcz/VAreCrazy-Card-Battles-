import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const keys = readFileSync('docs/story/art-map.tsv', 'utf8').split('\n').filter(Boolean).map(l => l.split('\t')[0]);
const file = (k: string) => `assets/story/follow-you/${k}.webp`;

describe('story art', () => {
  it('every art key in the manifest exists on disk and is under 250 KB', () => {
    expect(keys.length).toBeGreaterThan(50);
    for (const k of keys) { expect(existsSync(file(k)), k).toBe(true); expect(statSync(file(k)).size, k).toBeLessThanOrEqual(250 * 1024); }
  });
  it('the red-cap BOBO image is not imported and reveal art uses reveal keys', () => {
    expect(keys.filter(k => k.startsWith('asuna-reveal-')).length).toBe(3);
    expect(keys.every(k => !/cap-red/.test(k))).toBe(true);
  });
});
