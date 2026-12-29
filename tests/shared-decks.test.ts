import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate';
import { CardService } from '../src/server/service';
import { Economy } from '../src/server/economy';
import { SharedDecks } from '../src/server/shared-decks';

const setup = async () => {
  const db = new PGlite(); await migrateUp(db); await db.exec('DELETE FROM shared_decks'); // migration 072 seeds the official decks
  const svc = new CardService(db, '/tmp/vcz-shared-test'), eco = new Economy(svc), sd = new SharedDecks(svc);
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const u = (await svc.login('a@x.com', 'password123')).user;
  expect((await svc.importCards(u, JSON.parse(readFileSync('db/seed/toon-cards.json', 'utf8')))).errors).toEqual([]);
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const ids = (await db.query<any>(`SELECT character_id id FROM cards WHERE card_type='character' AND level=15 AND status<>'archived' ORDER BY character_id`)).rows.map((r: any) => r.id as string);
  const deck: string[] = []; for (const id of ids) if (deck.length < 40) deck.push(id);   // single-copy rule: 1 of each free Lv.15 character
  return { db, eco, sd, deck, u, a: await eco.createProfile('Alice'), b: await eco.createProfile('Bob') };
};

describe('shared decks (Deck แนะนำ)', () => {
  it('a player publishes a valid deck; everyone sees it; only the owner is marked mine', async () => {
    const { sd, deck, a, b } = await setup();
    expect(deck).toHaveLength(40);
    const r = await sd.publish(a.key, { name: '  ไฟลุก  ', cards: deck });
    const la = await sd.list(a.key), lb = await sd.list(b.key), lg = await sd.list(undefined);
    expect(la).toHaveLength(1); expect(la[0]).toMatchObject({ id: r.id, name: 'ไฟลุก', author: 'Alice', copies: 0, mine: true });
    expect(lb[0].mine).toBe(false); expect(lg[0].mine).toBe(false); expect(lg[0].cards).toEqual(deck);
  });
  it('needs a profile, a name and a legal deck; max 3 per player', async () => {
    const { sd, deck, a } = await setup();
    await expect(sd.publish(undefined, { name: 'x', cards: deck })).rejects.toMatchObject({ code: 401 });
    await expect(sd.publish(a.key, { name: '   ', cards: deck })).rejects.toMatchObject({ code: 422 });
    await expect(sd.publish(a.key, { name: 'x', cards: deck.slice(0, 30) })).rejects.toMatchObject({ code: 400 });
    await expect(sd.publish(a.key, { name: 'x', cards: [...deck.slice(0, 39), 'NOPE-999'] })).rejects.toMatchObject({ code: 400 });
    for (let i = 0; i < 3; i++) await sd.publish(a.key, { name: 'd' + i, cards: deck });
    await expect(sd.publish(a.key, { name: 'd4', cards: deck })).rejects.toMatchObject({ code: 409 });
  });
  it('only the owner can delete; copy counter goes up; popular sort uses it', async () => {
    const { sd, deck, a, b } = await setup();
    const x = await sd.publish(a.key, { name: 'one', cards: deck }), y = await sd.publish(b.key, { name: 'two', cards: deck });
    await expect(sd.remove(b.key, x.id)).rejects.toMatchObject({ code: 404 });
    await sd.copied(y.id); await sd.copied(y.id); await sd.copied(x.id);
    expect((await sd.list(a.key, 'popular'))[0].id).toBe(y.id);
    await sd.remove(a.key, x.id); expect((await sd.list(a.key)).map((d: any) => d.id)).toEqual([y.id]);
  });
  it('moderation: hidden decks disappear from the list; non-admins cannot moderate', async () => {
    const { sd, deck, a, u } = await setup();
    const x = await sd.publish(a.key, { name: 'one', cards: deck });
    await expect(sd.moderate({ role: 'viewer' }, x.id, { status: 'hidden' })).rejects.toMatchObject({ code: 403 });
    await sd.moderate(u, x.id, { status: 'hidden' });
    expect(await sd.list(a.key)).toHaveLength(0);
  });
});
