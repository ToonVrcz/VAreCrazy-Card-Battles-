import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { validateSupport } from '../src/engine/support-registry.ts';
import { FUSION_RESULT, FUSION_TOP, THEMED_FUSION, themedPairOk } from '../src/engine/game.ts';
import { parseEffect } from '../src/engine/effects.ts';
import { PACKS_SRV } from '../src/server/economy.ts';

const J = (f: string) => JSON.parse(readFileSync(`db/seed/${f}.json`, 'utf8'));
const up = readFileSync('db/migrations/113_satoshi_pack.up.sql', 'utf8');
const ids = [...new Set([...up.matchAll(/'((?:SPL|TRP|FUS)-\d{3}|[A-Z-]+-015)'/g)].map(m => m[1]))].filter(x => !['SATOSHI-015', 'SPL-029'].includes(x));
const sup = [...J('draw-cards'), ...J('signature-cards')].filter((c: any) => ids.includes(c.character_id));
const chars = J('toon-cards').filter((c: any) => ids.includes(c.character_id));

describe('SATOSHI pack', () => {
  it('38 new cards = 10 characters, 24 spell/trap, 4 themed Fusion, each with art', () => {
    expect(ids).toHaveLength(38); expect(chars).toHaveLength(10); expect(sup).toHaveLength(24);
    expect(J('support-cards').filter((c: any) => ids.includes(c.character_id))).toHaveLength(4);
    for (const i of ids) expect(existsSync(`assets/cards/${i}.jpg`), i).toBe(true);
    for (const r of ['FUS-010', 'FUS-011', 'FUS-012', 'FUS-013']) expect(existsSync(`assets/cards/${FUSION_RESULT[r].id}.jpg`)).toBe(true);
  });
  it('every spell/trap passes the validator and every ability runs in the engine', () => {
    for (const c of sup) expect(validateSupport(c.support, { cardType: c.card_type }).errors, c.character_id).toEqual([]);
    for (const c of chars) expect(parseEffect(c.effects[0]), c.character_id).toBeTruthy();
  });
  it('themed Fusion: only its own pair, the fixed top card is one of the pair, and the pair is a Fusion pair', () => {
    const fp = J('fusion-pairs'), ch = (chain: string) => ({ id: chain, name: chain, type: 'character', level: 15, chain } as any);
    for (const f of ['FUS-010', 'FUS-011', 'FUS-012', 'FUS-013']) {
      const [a, b] = THEMED_FUSION[f].pair, fc = { id: f } as any;
      expect([a, b]).toContain(FUSION_TOP[f]); expect(themedPairOk(fc, ch(a), ch(b))).toBe(true); expect(themedPairOk(fc, ch(a), ch('bobo'))).toBe(false);
      expect(fp.some((x: any) => x.a === a && x.b === b)).toBe(true);
    }
  });
  it('is sold like the Follow You pack', () => { expect(PACKS_SRV['satoshi']).toEqual(PACKS_SRV['follow-you']); });
});
