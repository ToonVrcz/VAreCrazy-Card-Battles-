import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';

// A Signature spell with an "ally" target can only be used on its linked character,
// so its text must name that character instead of "any one ally".
const cards = readdirSync('db/seed').filter(f => f.endsWith('.json')).flatMap(f => {
  const j = JSON.parse(readFileSync('db/seed/' + f, 'utf8'));
  return Array.isArray(j) ? j : [];
});
const linked = cards.filter((c: any) => c?.support?.kind === 'spell' && c.support.link && c.support.ops.some((o: any) => o.who === 'ally'));

describe('linked spell card text', () => {
  it('finds the linked spells', () => expect(linked.length).toBeGreaterThan(10));
  it('never says it works on any one ally', () => {
    expect(linked.filter((c: any) => c.rules_text.includes('ตัวละครฝ่ายเรา 1 ตัว')).map((c: any) => c.character_id)).toEqual([]);
  });
});
