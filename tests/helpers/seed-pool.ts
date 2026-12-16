import { readFileSync } from 'node:fs';
import type { CardDef } from '../../src/engine/game';
/** The seed cards as engine CardDefs (same mapping as src/play-entry.ts `defs`), keyed by character id. Enough to run validateDeck without a database. */
export function seedPool(): Map<string, CardDef> {
  const out = new Map<string, CardDef>();
  for (const f of ['toon-cards', 'support-cards', 'spell-cards', 'trap-cards']) {
    for (const c of JSON.parse(readFileSync(`db/seed/${f}.json`, 'utf8'))) out.set(c.character_id, { id: c.character_id, name: c.name, type: c.card_type, level: c.level ?? null, chain: c.chain_key ?? null, hp: c.hp ?? null, atk: c.atk ?? null, def: c.def ?? 0, element: c.element ?? null } as CardDef);
  }
  return out;
}
/** A legal 40-card deck: 3 copies of 13 Lv.15 characters (skipping `avoid`) plus one more. */
export function legalDeck(pool: Map<string, CardDef>, avoid: string[] = []): string[] {
  const l15 = [...pool.values()].filter(c => c.type === 'character' && c.level === 15 && !avoid.includes(c.id)).map(c => c.id), d: string[] = [];
  for (const id of l15.slice(0, 40)) d.push(id);   // single-copy rule (owner 2026-12-16): a new profile may use ONE copy of each free Lv.15 character
  for (let i = 0; d.length < 40; i++) d.push(l15[i % l15.length]);
  return d;
}
