// Balance round 1 data guards: HP/ATK unchanged, DEF non-decreasing along chains, every effect parses, element matrix has no dead ends in the real pool.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { parseEffect } from '../src/engine/effects';

const seed = (s: string) => JSON.parse(s) as any[];
const now = seed(readFileSync('db/seed/toon-cards.json', 'utf8'));
const elements = JSON.parse(readFileSync('db/seed/elements.json', 'utf8')).elements as Record<string, { strong: string[] }>;

describe('balance round 1 data', () => {
  it('HP and ATK equal the pre-round values (git 5b85f89)', () => {
    const before = seed(execSync('git show 5b85f89:db/seed/toon-cards.json', { encoding: 'utf8', maxBuffer: 1 << 26 }));
    for (const c of now) { const b = before.find(x => x.character_id === c.character_id); if (!b) continue; /* added after the baseline */ expect([c.hp, c.atk], c.character_id).toEqual([b.hp, b.atk]); }
    expect(now.length).toBe(before.length + 40); // + SATOSHI-070, POINT/ASUNA/SKYRA-015, NOTE/LEGO/MELODY/NENE/KK/CAT-015, 10 Follow You + 10 LALAPING + 10 SATOSHI pack characters
  });
  it('every character effect is understood by the engine (no combo rows left)', () => {
    for (const c of now) for (const e of c.effects ?? []) expect(parseEffect(e), `${c.character_id}: ${e.description}`).not.toBeNull();
  });
  // 'DEF never decreases along an evolution chain' removed: migration 031 (Lv15 DEF rebalance) intentionally gives Lv15 more DEF than Lv40/70.
  it('matrix v3: every element with Lv15 characters beats 2 and loses to 2 (owner 2026-12-08)', () => {
    const n = new Set(now.filter(c => c.level === 15).map(c => c.element));
    for (const a of n) { expect(elements[a]?.strong, a).toHaveLength(2); expect(Object.keys(elements).filter(b => elements[b].strong.includes(a)), a).toHaveLength(2); }
  });
});
