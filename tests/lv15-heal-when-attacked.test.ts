import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { createGame, act, type CardDef, type Game, type Action } from '../src/engine/game';
import { CardService } from '../src/server/service';
import { parseEffect } from '../src/engine/effects';

const row = { trigger: 'turn_end', description: 'x', action_text: 'ฟื้น HP 10', target_text: 'ตัวละครฝ่ายเรา 1 ใบ', condition_text: 'ตัวเองถูกโจมตีในเทิร์นของคู่ต่อสู้', cost_text: null, duration: 'instant', duration_turns: null, use_limit: 'once_per_turn' };
const ch = (id: string, hp = 50, atk = 5, effects?: any[]): CardDef => ({ id, name: id, type: 'character', level: 15, chain: id.split('-')[0], hp, atk, def: 0, element: 'neutral', ...(effects ? { effects } : {}) } as any);
const filler = () => Array.from({ length: 30 }, (_, i) => ch(`F${i}-15`));
const run = (g: Game, ...as: Action[]) => as.reduce(act, g);
const fx = parseEffect(row as any)!;

describe('ally_attacked condition', () => {
  it('parses only on turn_end', () => {
    expect(fx.cond).toBe('ally_attacked');
    expect(parseEffect({ ...row, trigger: 'on_summon' } as any)).toBeNull();
  });
  const play = (attack: boolean, other = false) => {
    const g0 = createGame([filler(), filler()], 3, 0, { interactive: false });
    g0.players[0].hand = other ? [ch('HEALER-15', 50, 5, [fx]), ch('BUDDY-15')] : [ch('HEALER-15', 50, 5, [fx])]; g0.players[1].hand = [ch('ATK-15', 50, 20)];
    let g = run(g0, { t: 'summon', hand: 0, slot: 0 }, { t: 'next' }, { t: 'next' });        // P0 turn 1
    g = run(g, { t: 'summon', hand: 0, slot: 0 }, { t: 'next' }, { t: 'next' });             // P1 turn 2
    g = run(g, ...(other ? [{ t: 'summon', hand: 0, slot: 1 } as Action] : []), { t: 'next' }, { t: 'next' });   // P0 turn 3 (no attack yet: flag clear)
    g.players[0].field[0]!.hp = 30;
    g = run(g, { t: 'next' }, ...(attack ? [{ t: 'attack', from: 0, to: other ? 1 : 0 } as Action] : []), { t: 'next' });   // P1 turn 4
    const afterAttack = g.players[0].field[0]!.hp;
    g = run(g, { t: 'next' }, { t: 'next' });                                                  // P0 turn 5 ends: effect runs here
    return { afterAttack, final: g.players[0].field[0]!.hp };
  };
  it('heals 10 at the end of own turn after one of our characters was attacked', () => {
    const r = play(true); expect(r.afterAttack).toBe(10); expect(r.final).toBe(20);
  });
  it('does not heal when only another ally was attacked', () => {
    const r = play(true, true); expect(r.final).toBe(30);
  });
  it('does not heal when nothing was attacked', () => {
    const r = play(false); expect(r.final).toBe(30);
  });
  it('migration 075 converts the two production rows (old seed state) and is reversible', async () => {
    const db = new PGlite(); await migrateUp(db);
    const svc = new CardService(db, '/tmp/vcz-test-storage');
    await svc.createUser('a@x.com', 'password123', 'super_admin');
    const u = (await svc.login('a@x.com', 'password123')).user;
    const seed = JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8'));
    const old = JSON.parse(JSON.stringify(seed));
    for (const c of Array.isArray(old) ? old : old.cards) if (['LALAPING-015', 'SMILE-015'].includes(c.character_id)) for (const e of c.effects) if (e.trigger === 'turn_end') e.condition_text = null;
    expect((await svc.importCards(u, old)).errors).toEqual([]);
    const q = async () => (await db.query<any>(`SELECT count(*)::int n FROM card_effects WHERE condition_text='ตัวเองถูกโจมตีในเทิร์นของคู่ต่อสู้'`)).rows[0].n;
    expect(await q()).toBe(0);
    const UP = readFileSync('db/migrations/075_lv15_heal_when_attacked.up.sql', 'utf8');
    await db.exec(UP); await db.exec(UP); expect(await q()).toBe(2);
    await db.exec(readFileSync('db/migrations/075_lv15_heal_when_attacked.down.sql', 'utf8')); expect(await q()).toBe(0);
  });
});
