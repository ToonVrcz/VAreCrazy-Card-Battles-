import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, refreshAuras, type CardDef } from '../src/engine/game';
import { validateSupport } from '../src/engine/support-registry';

const ch = (id: string, chain: string, level = 15): CardDef => ({ id, name: id, type: 'character', level, chain, hp: 60, atk: 20, def: 5, element: 'fire' } as any);
const eq = (link: string, stat: 'atk' | 'def' | 'hp' = 'atk', amount = 4, id = 'EQ-1'): CardDef => ({ id, name: id, type: 'spell', support: { kind: 'spell', link, ops: [{ op: 'equip', who: 'ally', stat, amount }] } } as any);
const unit = (c: CardDef, uid: number) => ({ uid, card: c, hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 0, attacked: false, lockedUntil: 0, poison: 0 }) as any;
const setup = (hand: CardDef[]) => {
  const g: any = createGame([Array(40).fill(ch('A', 'baby')), Array(40).fill(ch('B', 'other'))] as any, 7, { first: 0 } as any);
  const me = g.players[0]; me.field[0] = unit(ch('A', 'baby'), 100); me.field[1] = unit(ch('B', 'other'), 101);
  me.hand = hand; g.active = 0; g.phase = 'main'; g.turn = 3; me.sigUsed = false; me.evolved = false;
  return g;
};

describe('equip cards', () => {
  it('validator accepts a well-formed equip card and rejects bad ones', () => {
    expect(validateSupport(eq('baby').support, { cardType: 'spell', chains: ['baby'] }).errors).toEqual([]);
    expect(validateSupport({ kind: 'trap', link: 'baby', trigger: 'enemy_attack', ops: [{ op: 'equip', who: 'ally', stat: 'atk', amount: 3 }] }).errors.length).toBeGreaterThan(0);
    expect(validateSupport({ kind: 'spell', link: 'baby', ops: [{ op: 'equip', who: 'link', stat: 'atk', amount: 3 }] }).errors.length).toBeGreaterThan(0);
  });
  it('casting places the card face-up in the back row and buffs the unit while it stays', () => {
    const g = setup([eq('baby')]);
    const g2: any = act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any) ?? g; refreshAuras(g2);
    const me = g2.players[0];
    expect(me.back[0]?.equip).toBe(100); expect(me.grave.length).toBe(0); expect(me.hand.length).toBe(0); expect(me.sigUsed).toBe(true);
    expect(me.field[0].atk + (me.field[0].auraAtk ?? 0)).toBe(24);
    refreshAuras(g2); expect(me.field[0].auraAtk).toBe(4);   // never accumulates
  });
  it('only the linked character can be chosen; one equip per unit; shares the 1-per-turn Signature quota', () => {
    const g = setup([eq('baby'), eq('baby', 'def', 3, 'EQ-2')]);
    expect([...new Set(legalActions(g).filter((a: any) => a.t === 'cast').map((a: any) => a.target.slot))]).toEqual([0]);
    expect(() => act(g, { t: 'cast', hand: 0, target: { slot: 1 } } as any)).toThrow();
    const g2: any = act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any) ?? g;
    expect(() => act(g2, { t: 'cast', hand: 0, target: { slot: 0 } } as any)).toThrow();   // Signature quota used
    g2.players[0].sigUsed = false;
    expect(() => act(g2, { t: 'cast', hand: 0, target: { slot: 0 } } as any)).toThrow(/แล้ว/);   // 1 equip per unit
  });
  it('goes to the graveyard when the unit leaves the field', () => {
    const g = setup([eq('baby', 'hp', 15)]);
    const g2: any = act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any) ?? g; refreshAuras(g2);
    const me = g2.players[0]; expect(me.field[0].maxHp).toBe(75);
    me.field[0] = null; refreshAuras(g2);
    expect(me.back[0]).toBeNull(); expect(me.grave.map((c: any) => c.id)).toContain('EQ-1');
  });
  it('needs a free back-row slot', () => {
    const g = setup([eq('baby')]); g.players[0].back = g.players[0].back.map(() => ({ card: ch('T', 'x'), setTurn: 0 }));
    expect(legalActions(g).filter((a: any) => a.t === 'cast').length).toBe(0);
    expect(() => act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any)).toThrow(/ช่องหลังเต็ม/);
  });
  it('stays attached when the unit evolves', () => {
    const g = setup([eq('baby'), { id: 'EVO', name: 'EVO', type: 'evolution' } as any]);
    g.players[0].extra = [ch('A40', 'baby', 40)];
    const g2: any = act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any) ?? g; g2.players[0].sigUsed = false;
    const g3: any = act(g2, { t: 'evolve', slot: 0, evo: 0, form: 0, sacrifice: [1] } as any) ?? g2; refreshAuras(g3); const me = g3.players[0];
    expect(me.back[0]?.equip).toBe(me.field[0].uid); expect(me.field[0].auraAtk).toBe(4);
  });
  it('is not destroyed by wipe_trap or the Spell that destroys a trap', () => {
    const g = setup([]); const en = g.players[1];
    en.back[0] = { card: eq('baby'), setTurn: 0, equip: 999 } as any; en.back[1] = { card: ch('T', 'x'), setTurn: 0 } as any;
    const sp: CardDef = { id: 'SPL-010', name: 'SPL-010', type: 'spell' } as any; g.players[0].hand = [sp];
    expect(legalActions(g).filter((a: any) => a.t === 'cast').map((a: any) => a.target.slot)).toEqual([1]);
    expect(() => act(g, { t: 'cast', hand: 0, target: { slot: 0 } } as any)).toThrow();
  });
});
