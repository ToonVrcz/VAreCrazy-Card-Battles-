import { describe, it, expect } from 'vitest';
import { createGame, act, legalActions } from '../src/engine/game';
import { validateSupport } from '../src/engine/support-registry';
import * as E from '../src/play-entry';
import { readFileSync } from 'node:fs';

const cards = (E.defs as any[]).filter(d => d.support && (d.type === 'spell' || d.type === 'trap'));
const ids = [...readFileSync('db/migrations/116_unique_support.up.sql', 'utf8').matchAll(/WHERE character_id='([^']+)';/g)].map(m => m[1]);
const shape = (s: any) => JSON.stringify([s.kind, s.trigger ?? '', s.source ?? '', s.ops.map((o: any) => [o.op, o.who ?? '', o.stat ?? '', o.until ?? '', o.element ?? '', o.to != null ? 'to' : '', (o.amount ?? 0) < 0 ? 'neg' : ''])]);
const plain = (i: number, chain = 'p' + i) => ({ id: 'P' + i, name: 'P' + i, type: 'character' as const, level: 15, hp: 200, atk: 20, def: 5, chain });
const deck = Array.from({ length: 40 }, (_, i) => plain(i));
const unit = (g: any, card: any, o: any = {}) => ({ uid: ++g.uid, card, hp: card.hp, maxHp: card.hp, atk: card.atk, def: card.def, bonusAtk: 0, bonusDef: 0, summonedTurn: 1, attacked: false, lockedUntil: 0, poison: 0, ...o });

/** Player 0 attacks / casts, player 1 answers. Whoever owns the card has a hurt linked unit, a hurt second unit, missing LP and a Lv.15 in the graveyard. */
function use(card: any) {
  const g: any = createGame([deck, deck], 3, 0, { interactive: false }); g.turn = 5;
  const sp = card.support, me = sp.kind === 'spell' ? 0 : 1, foe = 1 - me;
  g.players[0].field.fill(null); g.players[1].field.fill(null); g.events = []; g.players[me].lp = 40; g.players[me].grave.push(plain(9));
  g.players[me].field[0] = unit(g, plain(1, sp.link || 'p1'), { hp: 60 }); g.players[me].field[1] = unit(g, plain(3), { hp: 50 });
  g.players[foe].field[0] = unit(g, plain(2));
  if (sp.kind === 'spell') {
    g.phase = 'main'; g.players[0].hand = [card];
    const who = sp.ops.find((o: any) => o.who === 'ally' || o.who === 'enemy')?.who;
    return { g, me, after: act(g, { t: 'cast', hand: 0, target: who ? { slot: who === 'ally' ? 1 : 0 } : {} }) as any };
  }
  g.players[1].back[0] = { card, setTurn: 1 };
  if (sp.trigger === 'enemy_target') {
    g.phase = 'main'; g.players[0].hand = [(E.defs as any[]).find(d => d.id === 'SPL-060')];
    return { g, me, after: act(g, { t: 'cast', hand: 0, target: { slot: 0 } }) as any };
  }
  g.phase = 'battle';
  if (sp.trigger === 'ally_grave') g.players[1].field[0].hp = 1;
  return { g, me, after: act(g, { t: 'attack', from: 0, to: 0 }) as any };
}

describe('spell and trap abilities are not repeated (owner 2027-01-02)', () => {
  it('no ability shape is shared by more than two cards, and every changed card is a valid config', () => {
    const groups: Record<string, string[]> = {};
    for (const c of cards) (groups[shape(c.support)] ??= []).push(c.id);
    expect(Object.values(groups).filter(v => v.length > 2)).toEqual([]);
    expect(ids.length).toBe(35);
    for (const id of ids) expect(validateSupport(cards.find(c => c.id === id).support).errors, id).toEqual([]);
  });
  it.each(ids)('%s: every part of it really happens', id => {
    const card = cards.find(c => c.id === id), { g, me, after } = use(card), ev = after.events as any[];
    for (const o of card.support.ops) {
      const label = `${id} ${o.op} ${JSON.stringify(ev.map(e => e.t))}`;
      if (o.op === 'draw') expect(ev.some(e => e.t === 'draw' && e.src === card.name), label).toBe(true);
      else if (o.op === 'heal_lp') expect(ev.some(e => e.t === 'heal' && e.why === 'lp' && e.src === card.name), label).toBe(true);
      else if (o.op === 'damage_lp') expect(g.players[1 - me].lp - after.players[1 - me].lp, label).toBeGreaterThanOrEqual(o.amount);
      else if (o.op === 'heal') expect(ev.some(e => e.t === 'heal' && e.src === card.name), label).toBe(true);
      else if (o.op === 'damage') expect(ev.some(e => e.t === 'dmg' && e.src === card.name && e.v === o.amount), label).toBe(true);
      else if (o.op === 'revive') expect(after.players[me].hand.some((c: any) => c.id === 'P9'), label).toBe(true);
      else if (o.op === 'negate_target') expect(ev.some(e => e.t === 'dmg'), label).toBe(false);
      else if (o.op === 'reduce_battle_damage') expect(60 - after.players[1].field[0].hp, label).toBe(15 - o.amount);
      else if (o.op === 'buff') {
        const side = o.who === 'enemy' || o.who === 'attacker' ? 1 - me : me;
        const seen = ev.some(e => e.t === 'buff' && e.src === card.name) || after.players[side].field.some((u: any) => u && (u.timed?.length || u.nextAtk));
        expect(o.amount < 0 ? after.players[side].field.some((u: any) => u?.timed?.some((t: any) => t.amount === o.amount)) || ev.some(e => e.t === 'trap_fired') : seen, label).toBe(true);
      }
    }
  });
  it.each(ids.filter(i => i.startsWith('TRP') && cards.find(c => c.id === i).support.ops.some((o: any) => o.who === 'attacker' && o.op === 'buff')))('%s: the attacker is really weaker in that fight', id => {
    const card = cards.find(c => c.id === id), { after } = use(card);
    const sum = (stat: string) => card.support.ops.reduce((n: number, o: any) => n + (o.who === 'attacker' && o.stat === stat ? o.amount : 0), 0);
    const direct = card.support.ops.reduce((n: number, o: any) => n + (o.op === 'damage' ? o.amount : 0), 0);
    expect(60 - after.players[1].field[0].hp).toBe(Math.max(1, 20 + sum('atk') - 5));
    expect(200 - after.players[0].field[0].hp).toBe(direct + 20 - Math.max(0, 5 + sum('def')));
  });
  it('a trap that kills the attacker ends the attack', () => {
    const card = cards.find(c => c.id === 'TRP-038'), g: any = createGame([deck, deck], 3, 0, { interactive: false });
    g.turn = 5; g.phase = 'battle'; g.events = [];
    g.players[0].field[0] = unit(g, plain(2), { hp: 5 }); g.players[1].field[0] = unit(g, plain(1)); g.players[1].back[0] = { card, setTurn: 1 };
    const a: any = act(g, { t: 'attack', from: 0, to: 0 });
    expect(a.players[0].field[0]).toBeNull();
    expect(a.players[1].field[0].hp).toBe(200);
  });
});

describe('legal actions', () => {
  it('does not offer the revive spell SPL-006 while there is no Lv.15 character in the graveyard', () => {
    const spl = (E.defs as any[]).find(d => d.id === 'SPL-006'), g: any = createGame([deck, deck], 3, 0, { interactive: false });
    g.turn = 5; g.phase = 'main'; g.players[0].hand = [spl];
    expect(legalActions(g).filter(a => a.t === 'cast')).toEqual([]);
    g.players[0].grave.push(plain(9));
    expect(legalActions(g).filter(a => a.t === 'cast')).toHaveLength(1);
  });
});
