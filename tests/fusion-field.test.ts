import { describe, it, expect } from 'vitest';
import { createGame, act, EngineError, type CardDef, type Game, type Action } from '../src/engine/game';

const ch = (id: string, level = 15, o: Partial<CardDef> = {}): CardDef => ({ id, name: id, type: 'character', level, chain: id.split('-')[0], hp: 50, atk: 30, def: 5, element: 'neutral', ...o });
const fus = { id: 'FUS-001', name: 'FUS-001', type: 'fusion', level: null, chain: null, hp: null, atk: null, def: null, element: null } as unknown as CardDef;
const filler = () => Array.from({ length: 30 }, (_, i) => ch(`FILL${i}-15`));
const run = (g: Game, ...as: Action[]) => as.reduce(act, g);
const err = (f: () => any) => { try { f(); } catch (e) { return e instanceof EngineError ? e.message : 'other'; } return null; };
const idx = (g: Game, id: string) => g.players[0].hand.findIndex(c => c.id === id);
/** Seat 0 has A-15 (and optionally B-15) on the field, with a Fusion card + the rest in hand, on a fresh own turn. */
const setup = (onField: string[], inHand: CardDef[]): Game => {
  let g = createGame([filler(), filler()], 3, 0, { fusionPairs: [{ a: 'A', b: 'B', hp: 20, atk: 10, def: 0 }] });
  g.players[0].hand = [...onField.map(id => ch(id)), fus, ...inHand];
  onField.forEach((_, i) => { g = run(g, { t: 'summon', hand: 0, slot: i }, { t: 'next' }, { t: 'next' }, { t: 'next' }, { t: 'next' }); });
  return g;
};

describe('Fusion pieces can come from the hand or the field', () => {
  it('field piece + hand piece: the field piece is consumed and the result lands on an empty slot', () => {
    let g = setup(['A-15'], [ch('B-15')]);
    expect(g.players[0].field[0]?.card.id).toBe('A-15');
    g = act(g, { t: 'fuse', fusion: idx(g, 'FUS-001'), top: 0, topField: true, bottom: idx(g, 'B-15'), slot: 1 });
    expect(g.players[0].field[0]).toBeNull(); expect(g.players[0].field[1]?.fused?.map(c => c.id)).toEqual(['A-15', 'B-15']);
    expect(g.players[0].hand.some(c => c.id === 'B-15' || c.id === 'FUS-001')).toBe(false);
    expect(g.players[0].evolved).toBe(true);   // Fusion = special summon (shares the Evolution flag)
  });
  it('both pieces on the field: the result may reuse one of their slots', () => {
    let g = setup(['A-15', 'B-15'], []);
    g = act(g, { t: 'fuse', fusion: idx(g, 'FUS-001'), top: 0, topField: true, bottom: 1, bottomField: true, slot: 0 });
    expect(g.players[0].field[1]).toBeNull(); expect(g.players[0].field[0]?.fused?.length).toBe(2);
  });
  it('rejects: an occupied slot that is not one of the pieces, a Fusion unit, a non-Lv15 unit, the same slot twice', () => {
    const g = setup(['A-15', 'B-15'], []);
    const f = (o: Partial<Extract<Action, { t: 'fuse' }>>) => () => act(g, { t: 'fuse', fusion: idx(g, 'FUS-001'), top: 0, topField: true, bottom: 1, bottomField: true, slot: 0, ...o });
    expect(err(f({ slot: 5 }))).toBeNull();
    const h = structuredClone(g); h.players[0].field[2] = { ...structuredClone(h.players[0].field[0]!), uid: 77, card: ch('C-15') };
    expect(err(() => act(h, { t: 'fuse', fusion: idx(h, 'FUS-001'), top: 0, topField: true, bottom: 1, bottomField: true, slot: 2 }))).toMatch('ช่องไม่ว่าง');
    const k = structuredClone(g); k.players[0].field[0]!.fused = [ch('A-15'), ch('B-15')];
    expect(err(() => act(k, { t: 'fuse', fusion: idx(k, 'FUS-001'), top: 0, topField: true, bottom: 1, bottomField: true, slot: 0 }))).toMatch('Lv.15');
    const l = structuredClone(g); l.players[0].field[0]!.card = ch('A-40', 40);
    expect(err(() => act(l, { t: 'fuse', fusion: idx(l, 'FUS-001'), top: 0, topField: true, bottom: 1, bottomField: true, slot: 0 }))).toMatch('Lv.15');
    expect(err(f({ bottom: 0 }))).toMatch('คนละใบ');
  });
  it('hand-only fusion still works exactly as before', () => {
    let g = createGame([filler(), filler()], 3, 0, { fusionPairs: [{ a: 'A', b: 'B', hp: 20, atk: 10, def: 0 }] });
    g.players[0].hand = [fus, ch('A-15'), ch('B-15')];
    g = act(g, { t: 'fuse', fusion: 0, top: 1, bottom: 2, slot: 3 });
    expect(g.players[0].field[3]?.fused?.length).toBe(2);
  });
});
