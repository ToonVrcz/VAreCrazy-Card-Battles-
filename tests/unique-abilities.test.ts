import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions, refreshAuras } from '../src/engine/game';
import * as E from '../src/play-entry';

const chars = E.defs.filter(d => d.type === 'character') as any[];
const byId = (id: string) => chars.find(d => d.id === id)!;
const plain = (i: number) => ({ id: 'P' + i, name: 'P' + i, type: 'character' as const, level: 15, hp: 200, atk: 20, def: 5, chain: 'p' + i });
const deck = Array.from({ length: 40 }, (_, i) => plain(i));
const unit = (g: any, card: any, o: any = {}) => ({ uid: ++g.uid, card, hp: card.hp, maxHp: card.hp, atk: card.atk, def: card.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 1, attacked: false, lockedUntil: 0, poison: 0, ...o });
function board() {
  const g: any = createGame([deck, deck], 3, 0, { interactive: false });
  g.turn = 5; g.players[0].field.fill(null); g.players[1].field.fill(null); g.events = [];
  return g;
}
/** Player 0 holds `card` plus a hurt ally; player 1 holds two sturdy characters. Then the ability's trigger is made to happen. */
function play(card: any) {
  const e = card.effects[0], g = board();
  const self = () => unit(g, card, { hp: Math.max(1, card.hp - 40) });
  g.players[1].field[0] = unit(g, plain(1), { hp: 150 }); g.players[1].field[1] = unit(g, plain(2), { hp: 150 });
  g.players[0].field[1] = unit(g, plain(3), { hp: 60 });
  if (e.trigger !== 'on_summon') g.players[0].field[0] = self();
  if (e.trigger === 'on_attack') {
    g.phase = 'battle';
    if (e.cond) { g.players[1].field[1] = null; g.players[1].field[0].hp = 1; g.players[1].field[1] = unit(g, plain(2), { hp: 150 }); }
    return act(g, { t: 'attack', from: 0, to: 0 });
  }
  if (e.trigger === 'on_summon') {
    g.phase = 'main'; g.players[0].hand = [card]; g.players[0].field[1].hp = 60;
    return act(g, legalActions(g).find((a: any) => a.t === 'summon')!);
  }
  if (e.trigger === 'on_destroyed' || e.trigger === 'to_graveyard') {
    g.phase = 'battle'; const from = e.trigger === 'on_destroyed' ? 0 : 1;
    g.players[0].field[from].hp = 1; g.players[0].field[0].hp = from ? g.players[0].field[0].hp : 1;
    return act(g, { t: 'attack', from, to: 0 });
  }
  if (e.trigger === 'turn_start') { g.active = 1; g.phase = 'battle'; return act(g, { t: 'next' }); }
  g.phase = 'battle'; return act(g, { t: 'next' });
}
const signature = (d: any) => (d.effects ?? []).map((e: any) => [e.trigger, e.target, e.kind, e.cond ?? '', e.amount < 0 ? 'neg' : '', e.perm ? 'perm' : '', e.cost ?? '', e.full ? 'full' : ''].join('|')).join('+');

const changed = 'BAM-015 BAMMIE-015 BOBO-015 DNMAN-015 LINLADA-015 MELON-015 MIKI-015 NORMAN-015 PKXCY-015 THAI26-015 ALPHA-MOTHER-015 CLOAKED-COPTER-015 FEAST-KNIGHT-015 FORGE-APPRENTICE-015 EMBER-SQUIRE-015 CAVE-CUB-015 FOLLOW-YOU-015 PK-015 FOREST-SEEKER-015 MAP-KEEPER-015 PILGRIM-015 PAGE-SPRITE-015 PIKACHU-015 ZEESKY-015 SKYRA-015 DISCIPLE-015 SHADE-BROKER-015 RAIN-COURIER-015 MOONFANG-015 CHOIR-SISTER-015 LOST-SOUL-015 BOOK-GHOST-015 RELIC-KEEPER-015 CRYSTAL-WARDEN-015 LAMP-NURSE-015 ALPHA-HOUND-015 MIST-WALKER-015 MARKET-CAT-015 COPTER-015 BUBBLE-SPRITE-015 MIRROR-SCRIBE-015 FOLLOW-YOU-040 NONG-TAENGMO-015 HARBOR-BOATMAN-015'.split(' ');

describe('character abilities are not repeated (owner 2027-01-02)', () => {
  it('no ability shape is shared by more than two characters', () => {
    const groups: Record<string, string[]> = {};
    for (const d of chars) if (d.effects?.length) (groups[signature(d)] ??= []).push(d.id);
    expect(Object.values(groups).filter(v => v.length > 2)).toEqual([]);
    expect(chars.flatMap(d => (d.fx ?? []).filter((f: any) => !f.ok))).toEqual([]);
  });
  it.each(changed)('%s does what it says', id => {
    const card = byId(id), e = card.effects[0], g: any = play(card);
    if (e.trigger === 'passive') {
      refreshAuras(g);
      const targets = g.players[0].field.filter(Boolean).filter((u: any) => e.target === 'allies' || u.card.id === id);
      for (const u of targets) expect(e.kind === 'atk' ? u.auraAtk : u.auraHp).toBe(e.amount);
    } else if (e.amount < 0) expect(g.players[1].field.some((u: any) => u && u.bonusAtk === e.amount)).toBe(true);
    else {
      const type = { heal: 'heal', damage: 'dmg', atk: 'buff', draw: 'draw' }[e.kind as 'heal'];
      expect(g.events.filter((x: any) => x.t === type && x.src === card.name).length, JSON.stringify(g.events.map((x: any) => x.t))).toBeGreaterThan(0);
    }
  });
  it('an attack ability that destroys the target ends that attack: no second hit, no counter', () => {
    const g = board(), card = byId('BAM-015');
    g.players[0].field[0] = unit(g, card); g.players[1].field[0] = unit(g, plain(1), { hp: 5, atk: 99 }); g.phase = 'battle';
    const after: any = act(g, { t: 'attack', from: 0, to: 0 });
    expect(after.players[1].field[0]).toBeNull();
    expect(after.players[0].field[0].hp).toBe(card.hp);
    expect(after.players[0].field[0].attacked).toBe(true);
    expect(after.events.some((x: any) => x.t === 'hit_detail')).toBe(false);
  });
});
