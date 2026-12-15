import { describe, it, expect } from 'vitest';
import { fusionBonus, createGame, act, type CardDef } from '../src/engine/game';
import { DEFAULT_CONFIG, resolveConfig, validateRuleValue } from '../src/engine/config';

const ch = (id: string, chain: string, level = 15): CardDef => ({ id, name: id, type: 'character', level, chain, hp: 50, atk: 20, def: 4 } as unknown as CardDef);
const mk = (cfg?: any, pairs: any[] = []) => createGame([[ch('a', 'a')], [ch('b', 'b')]], 1, 0, { fusionPairs: pairs, cfg });

describe('fusion for every pair', () => {
  it('an unticked pair really fuses on the field (HP/ATK/DEF = top 100% + bottom 30% (rule default) + standard bonus)', () => {
    const g = mk({ ...DEFAULT_CONFIG, fusionAny: { hp: 20, atk: 10, def: 0 } });
    let me = g.players[0]; const fus = { id: 'f', name: 'FUS', type: 'fusion' } as unknown as CardDef;
    me.hand = [fus, ch('x', 'a'), ch('y', 'c')]; me.summoned = false; g.active = 0; g.phase = 'main';
    const g2 = act(g, { t: 'fuse', fusion: 0, top: 1, bottom: 2, slot: 0 });
    me = g2.players[0]; const u = me.field[0]!; expect(u.fused?.length).toBe(2);
    expect(u.maxHp).toBe(50 + 15 + 20); expect(u.atk).toBe(20 + 6 + 10); expect(u.def).toBe(4 + 1 + 0);
  });
  it('off by default: only ticked pairs fuse (old behaviour)', () => {
    const g = mk(undefined, [{ a: 'a', b: 'b', hp: 20, atk: 5, def: 0 }]);
    expect(fusionBonus(g, ch('x', 'a'), ch('y', 'b'))).toEqual({ hp: 20, atk: 5, def: 0 });
    expect(fusionBonus(g, ch('x', 'a'), ch('y', 'c'))).toBeNull();
  });
  it('on: unticked pairs get the standard bonus, ticked pairs keep their own, same chain still cannot', () => {
    const g = mk({ ...DEFAULT_CONFIG, fusionAny: { hp: 20, atk: 10, def: 0 } }, [{ a: 'a', b: 'b', hp: 25, atk: 5, def: 1 }]);
    expect(fusionBonus(g, ch('x', 'a'), ch('y', 'b'))).toEqual({ hp: 25, atk: 5, def: 1 });
    expect(fusionBonus(g, ch('x', 'a'), ch('y', 'c'))).toEqual({ hp: 20, atk: 10, def: 0 });
    expect(fusionBonus(g, ch('x', 'a'), ch('y', 'a'))).toBeNull();
  });
  it('rule value is validated and resolved', () => {
    expect(validateRuleValue('fusion_any_pair', { enabled: true, hp: 20, atk: 10, def: 0 })).toBeNull();
    expect(validateRuleValue('fusion_any_pair', { enabled: 'yes', hp: 20, atk: 10, def: 0 })).not.toBeNull();
    expect(validateRuleValue('fusion_any_pair', { enabled: true, hp: -1, atk: 10, def: 0 })).not.toBeNull();
    expect(resolveConfig([{ key: 'fusion_any_pair', value: { enabled: true, hp: 20, atk: 10, def: 0 } }]).fusionAny).toEqual({ hp: 20, atk: 10, def: 0 });
    expect(resolveConfig([{ key: 'fusion_any_pair', value: { enabled: false, hp: 20, atk: 10, def: 0 } }]).fusionAny).toBeNull();
  });
});
