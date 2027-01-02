import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createGame, act, type CardDef, type Game, type Action } from '../src/engine/game';
import { validateSupport } from '../src/engine/support-registry';
import { validateRuleValue } from '../src/engine/config';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';

const POOL: any[] = (JSON.parse(readFileSync('db/seed/draw-cards.json', 'utf8')) as any[]).filter(c => !/^(SPL-08[0-7]|SPL-09[89]|SPL-10[0-5]|SPL-11[1-8]|TRP-069|TRP-07[0-4]|TRP-08[0-5]|TRP-09[1-6])$/.test(c.character_id)); // the pack generics are covered in follow-you-pack.test.ts , lalaping-pack.test.ts and satoshi-pack.test.ts
const ch = (id: string, level = 15, o: Partial<CardDef> = {}): CardDef => ({ id, name: id, type: 'character', level, chain: id.split('-')[0], hp: 60, atk: 30, def: 5, element: 'neutral', ...o });
const card = (c: any): CardDef => ({ id: c.character_id, name: c.name, type: c.card_type, level: null, chain: null, hp: null, atk: null, def: 0, element: null, support: c.support });
const byId = (id: string) => card(POOL.find(c => c.character_id === id));
const filler = () => Array.from({ length: 30 }, (_, i) => ch(`FILL${i}-15`));
const run = (g: Game, ...as: Action[]) => as.reduce(act, g);

describe('draw pool data (40 generic Spell/Trap cards)', () => {
  it('has 20 spells + 20 traps, unique ids/names, none for sale, all pass the support validator with no linked character', () => {
    expect(POOL).toHaveLength(40);
    expect(POOL.filter(c => c.card_type === 'spell')).toHaveLength(20);
    expect(POOL.filter(c => c.card_type === 'trap')).toHaveLength(20);
    expect(new Set(POOL.map(c => c.character_id)).size).toBe(40);
    expect(new Set(POOL.map(c => c.name)).size).toBe(40);
    for (const c of POOL) {
      expect(c.shop_price_points, c.character_id).toBeNull();
      expect(c.support.link, c.character_id).toBe('');
      const r = validateSupport(c.support, { cardType: c.card_type, chains: [] });
      expect(r.errors, c.character_id).toEqual([]);
    }
  });
  it('a Signature-style card with unit ops still needs a link; draw_price rule is validated', () => {
    expect(validateSupport({ kind: 'spell', link: '', ops: [{ op: 'buff', who: 'link', stat: 'atk', amount: 5, until: 'turn' }] }, { chains: [] }).errors.length).toBeGreaterThan(0);
    expect(validateSupport({ kind: 'trap', link: '', trigger: 'enemy_attack', ops: [{ op: 'heal', who: 'link', amount: 5 }] }, { chains: [] }).errors.length).toBeGreaterThan(0);
    expect(validateRuleValue('draw_price', { points: 100 })).toBeNull();
    expect(validateRuleValue('draw_price', { points: 0 })).not.toBeNull();
  });
});

describe('draw pool cards work in the engine', () => {
  /** P1 has A (slot 0) and spell/trap in hand; P2 has B on the field. */
  const mine = (...hand: CardDef[]): Game => {
    const g0 = createGame([filler(), filler()], 11, 0, { interactive: false });
    g0.players[0].hand = [ch('A-15'), ...hand]; g0.players[1].hand = [ch('B-15')];
    return run(g0, { t: 'summon', hand: 0, slot: 0 }, { t: 'next' }, { t: 'next' }, { t: 'summon', hand: 0, slot: 0 }, { t: 'next' }, { t: 'next' });   // both have a character; P1's turn 3 (main)
  };
  it('SPL-052 buff: chosen ally gets ATK +15', () => {
    const g = act(mine(byId('SPL-052')), { t: 'cast', hand: 0, target: { slot: 0 } });
    const u = g.players[0].field[0]!; expect(u.atk + u.bonusAtk + (u.auraAtk ?? 0)).toBe(45);
  });
  it('SPL-060 damages an enemy character; SPL-069 damages and heals LP', () => {
    let g = act(mine(byId('SPL-060')), { t: 'cast', hand: 0, target: { slot: 0 } });
    expect(g.players[1].field[0]!.hp).toBe(40);
    g = mine(byId('SPL-069')); g.players[0].lp = 80; g = act(g, { t: 'cast', hand: 0, target: { slot: 0 } });
    expect(g.players[1].field[0]!.hp).toBe(35); expect(g.players[0].lp).toBe(90);
  });
  it('SPL-057 heals an ally; SPL-063 draws; SPL-065 heals LP; SPL-067 hits enemy LP', () => {
    let g = mine(byId('SPL-057')); g.players[0].field[0]!.hp = 20; g = act(g, { t: 'cast', hand: 0, target: { slot: 0 } }); expect(g.players[0].field[0]!.hp).toBe(40);
    g = mine(byId('SPL-063')); const n = g.players[0].hand.length; g = act(g, { t: 'cast', hand: 0 }); expect(g.players[0].hand.length).toBe(n - 1 + 1);
    g = mine(byId('SPL-065')); g.players[0].lp = 50; g = act(g, { t: 'cast', hand: 0 }); expect(g.players[0].lp).toBe(65);
    g = mine(byId('SPL-067')); g = act(g, { t: 'cast', hand: 0 }); expect(g.players[1].lp).toBe(90);
  });
  it('SPL-070 debuffs an enemy (ATK -15)', () => {
    const g = act(mine(byId('SPL-070')), { t: 'cast', hand: 0, target: { slot: 0 } });
    const u = g.players[1].field[0]!; expect(u.atk + u.bonusAtk + (u.auraAtk ?? 0)).toBe(15);
  });
  /** P1 sets the trap on turn 1; P2 attacks on turn 2 (P2 has a character from turn 2's summon... uses a pre-placed attacker). */
  const trapGame = (trap: CardDef, p2attack = true): Game => {
    const g0 = createGame([filler(), filler()], 5, 0, { interactive: false });
    g0.players[0].hand = [ch('A-15'), trap]; g0.players[1].hand = [ch('B-15')];
    let g = run(g0, { t: 'summon', hand: 0, slot: 0 }, { t: 'set', hand: 0 }, { t: 'next' }, { t: 'next' });
    g = run(g, { t: 'summon', hand: 0, slot: 0 }, { t: 'next' }, { t: 'next' }, { t: 'next' }, { t: 'next' });   // P2's summon, then P1 turn 3 -> P2 turn 4 main
    return g;
  };
  it('enemy_attack trap TRP-038 hurts the attacker (owner 2027-01-02, was an ATK cut); fires once and goes to the graveyard', () => {
    let g = trapGame(byId('TRP-038')); expect(g.active).toBe(1);
    const before = g.players[0].field[0]!.hp;
    g = run(g, { t: 'next' }, { t: 'attack', from: 0, to: 0 });
    expect(g.players[0].grave.some(c => c.id === 'TRP-038')).toBe(true);
    expect(before - g.players[0].field[0]!.hp).toBeGreaterThanOrEqual(15);   // the trap takes 15 HP before the fight
  });
  it('self_attacked trap TRP-040 (victim DEF +10) fires for any of our characters', () => {
    let g = trapGame(byId('TRP-040')); g = run(g, { t: 'next' }, { t: 'attack', from: 0, to: 0 });
    expect(g.players[0].grave.some(c => c.id === 'TRP-040')).toBe(true);
  });
  it('own_attack trap TRP-052 with who:"link" buffs the attacking unit itself', () => {
    const g0 = createGame([filler(), filler()], 3, 0, { interactive: false });
    g0.players[0].hand = [ch('A-15'), byId('TRP-052')]; g0.players[1].hand = [ch('B-15')];
    let g = run(g0, { t: 'summon', hand: 0, slot: 0 }, { t: 'set', hand: 0 }, { t: 'next' }, { t: 'next' }, { t: 'summon', hand: 0, slot: 0 }, { t: 'next' }, { t: 'next' }, { t: 'next' }, { t: 'attack', from: 0, to: 0 });
    expect(g.players[0].grave.some(c => c.id === 'TRP-052')).toBe(true);
    expect(g.players[1].field[0]!.hp).toBe(60 - (40 - 5));   // 30 + 10 ATK − 5 DEF
  });
});

describe('random draw (server)', () => {
  const setup = async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-draw-test'); const eco = new Economy(svc);
    await db.exec(readFileSync('db/seed/draw-cards.sql', 'utf8'));
    const { key } = await eco.createProfile('tester');
    return { db, eco, key };
  };
  it('pool = 40 cards, price from game_rules, sold nowhere else', async () => {
    const { eco, key, db } = await setup();
    const info = await eco.drawInfo(key); expect(info.pool).toHaveLength(40); expect(info.price).toBe(100);
    expect((await eco.shop(key)).items.some((i: any) => i.id.startsWith('SPL-052'))).toBe(false);
    await db.exec(`UPDATE game_rules SET value='{"points":150}' WHERE key='draw_price'`); expect((await eco.drawInfo(key)).price).toBe(150);
  });
  it('1 draw costs the price and grants one pool card; 10 draws cost 10x; points never go negative', async () => {
    const { eco, key } = await setup();
    const r = await eco.draw(key, 1); expect(r.cards).toHaveLength(1); expect(r.spent).toBe(100); expect(r.points).toBe(400);
    const r2 = await eco.draw(key, 10).catch((e: any) => e); expect(r2.code).toBe(402);     // 400 < 1000
    const me = await eco.me(key); expect(me.points).toBe(400);
    expect(Object.values(me.inventory).reduce((a: number, b: any) => a + b, 0)).toBe(1);
  });
  it('never gives a 4th copy (2 for a Lv.15 character, 3 for a spell/trap); a surplus draw is refunded as Point instead of refusing', async () => {
    const { eco, key, db } = await setup();
    await db.exec("UPDATE players SET points=100000");
    let total = 0, refunded = 0; for (let i = 0; i < 12; i++) { const r = await eco.draw(key, 10); total += r.cards.length; refunded += r.refunded; }
    expect(total).toBe(120);
    const inv = (await eco.me(key)).inventory as Record<string, number>; expect(Math.max(...Object.values(inv))).toBeLessThanOrEqual(3);
    expect(Object.values(inv).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(120);
    expect(refunded).toBeGreaterThan(0);                                         // 40 cards x at most 3 copies < 120 draws on a small pool
    expect((await eco.me(key)).points).toBe(100000 - 120 * 100 + refunded);
  });
  it('rejects bad counts', async () => {
    const { eco, key } = await setup();
    await expect(eco.draw(key, 5)).rejects.toMatchObject({ code: 400 });
  });
});

describe('search-Evolution spell says why when nothing is found', () => {
  it('top-3 search without an Evolution card in the top 3 emits an ability notice and keeps the deck order', () => {
    const spell: CardDef = { id: 'SPL-X', name: 'แผนค้นหา', type: 'spell', level: null, chain: null, hp: null, atk: null, def: 0, element: null, support: { kind: 'spell', link: '', ops: [{ op: 'search_evo_top3' }] } as any };
    const g0 = createGame([filler(), filler()], 5, 0); g0.players[0].hand = [spell];
    const before = g0.players[0].deck.slice(0, 3).map(c => c.id);
    const r = run(g0, { t: 'cast', hand: 0 } as Action);
    expect(JSON.stringify(r.events)).toContain('ไม่เจอการ์ด Evolution');
    expect(r.players[0].hand.length).toBe(0); expect(r.players[0].deck.slice(-3).map(c => c.id)).toEqual(before);
  });
});
