import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions } from '../src/engine/game';
import { botPick } from '../src/engine/bot';
const ch = (id: string, effects: any[] = []) => ({ id, name: id, type: 'character', level: 15, chain: id, hp: 80, atk: 20, def: 8, element: null, effects } as any);
const buff = { trigger: 'on_summon', target: 'self', kind: 'atk', amount: 5, perm: true, limit: 'game', text: 'ATK +5' };
const mk = (manual: boolean) => {
  const filler = Array.from({ length: 30 }, (_, i) => ch('X' + i));
  const g = createGame([[ch('A', [buff]), ...filler], [...filler]], 1, 0, { interactive: true, manualSkill: manual } as any);
  g.players[0].hand = [ch('A', [buff])]; return g;
};
describe('manual skill (press to use) for summon/evolve abilities', () => {
  it('flag off: the ability fires on summon as before', () => {
    const g = act(mk(false), { t: 'summon', hand: 0, slot: 0 }); const u = g.players[0].field[0]!;
    expect(u.bonusAtk).toBe(5); expect(u.pend).toBeUndefined();
  });
  it('flag on: summon only readies the ability; the skill action uses it once', () => {
    let g = act(mk(true), { t: 'summon', hand: 0, slot: 0 }); let u = g.players[0].field[0]!;
    expect(u.bonusAtk).toBe(0); expect(u.pend).toHaveLength(1);
    expect(legalActions(g).some(a => a.t === 'skill' && a.slot === 0)).toBe(true);
    g = act(g, { t: 'skill', slot: 0 }); u = g.players[0].field[0]!;
    expect(u.bonusAtk).toBe(5); expect(u.pend).toBeUndefined();
    expect(legalActions(g).some(a => a.t === 'skill')).toBe(false);
    expect(() => act(g, { t: 'skill', slot: 0 })).toThrow();
  });
  it('skill is refused outside the main phase and on an empty slot', () => {
    const g = act(mk(true), { t: 'summon', hand: 0, slot: 0 });
    expect(() => act(g, { t: 'skill', slot: 3 })).toThrow();
    const g2 = act(g, { t: 'next' }); expect(() => act(g2, { t: 'skill', slot: 0 })).toThrow();
  });
  it('the bot presses the skill and never loops on an ability it cannot use', () => {
    const heal = { trigger: 'on_summon', target: 'ally1', kind: 'heal', amount: 10, limit: 'game', text: 'heal' };
    const filler = Array.from({ length: 30 }, (_, i) => ch('X' + i));
    let g = createGame([[ch('H', [heal]), ...filler], [...filler]], 1, 0, { interactive: true, manualSkill: true } as any);
    g.players[0].hand = [ch('H', [heal])];
    for (let n = 0; n < 12 && g.active === 0 && g.winner === null; n++) g = act(g, botPick(g, 'hard'));
    expect(g.active).toBe(1);   // the turn ended: no endless skill loop
  });
});
