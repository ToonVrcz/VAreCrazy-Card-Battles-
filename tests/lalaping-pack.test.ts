import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { validateSupport } from '../src/engine/support-registry.ts';
import { FUSION_RESULT, FUSION_TOP, THEMED_FUSION, themedPairOk } from '../src/engine/game.ts';
import { parseEffect } from '../src/engine/effects.ts';
import { PACKS_SRV } from '../src/server/economy.ts';

const J = (f: string) => JSON.parse(readFileSync(`db/seed/${f}.json`, 'utf8'));
const up = readFileSync('db/migrations/110_lalaping_pack.up.sql', 'utf8');
const ids = [...new Set([...up.matchAll(/'((?:SPL|TRP|FUS)-\d{3}|[A-Z-]+-015)'/g)].map(m => m[1]))].filter(x => !['LALAPING-015', 'SPL-020'].includes(x));
const sup = [...J('draw-cards'), ...J('signature-cards')].filter((c: any) => ids.includes(c.character_id));
const chars = J('toon-cards').filter((c: any) => ids.includes(c.character_id));

describe('LALAPING pack', () => {
  it('27 new cards now = 10 characters, 17 spell/trap, each with art; 11 wait for their pictures and are nowhere in the game data', () => {
    expect(ids).toHaveLength(27); expect(chars).toHaveLength(10); expect(sup).toHaveLength(17);
    const held = [...new Set([...readFileSync('db/pending/lalaping_pack_part2.up.sql', 'utf8').matchAll(/'((?:SPL|TRP|FUS)-\d{3})'/g)].map(m => m[1]))], seed = ['draw-cards', 'signature-cards', 'support-cards', 'toon-cards'].flatMap(f => J(f).map((c: any) => c.character_id));
    expect(held).toHaveLength(11); for (const h of held) { expect(ids).not.toContain(h); expect(seed).not.toContain(h); }
    for (const i of ids) expect(existsSync(`assets/cards/${i}.jpg`), i).toBe(true);
    for (const r of ['FUS-006', 'FUS-007', 'FUS-008', 'FUS-009']) expect(existsSync(`assets/cards/${FUSION_RESULT[r].id}.jpg`)).toBe(true);
  });
  it('every spell/trap passes the validator and every ability runs in the engine', () => {
    for (const c of sup) expect(validateSupport(c.support, { cardType: c.card_type }).errors, c.character_id).toEqual([]);
    for (const c of chars) expect(parseEffect(c.effects[0]), c.character_id).toBeTruthy();
  });
  it('themed Fusion: only its own pair, the fixed top card is one of the pair, and the pair is a Fusion pair', () => {
    const fp = J('fusion-pairs'), ch = (chain: string) => ({ id: chain, name: chain, type: 'character', level: 15, chain } as any);
    for (const f of ['FUS-006', 'FUS-007', 'FUS-008', 'FUS-009']) {
      const [a, b] = THEMED_FUSION[f].pair, fc = { id: f } as any;
      expect([a, b]).toContain(FUSION_TOP[f]); expect(themedPairOk(fc, ch(a), ch(b))).toBe(true); expect(themedPairOk(fc, ch(a), ch('satoshi'))).toBe(false);
      expect(fp.some((x: any) => x.a === a && x.b === b)).toBe(true);
    }
  });
  it('is sold like the Follow You pack', () => { expect(PACKS_SRV['lalaping']).toEqual(PACKS_SRV['follow-you']); });
});
