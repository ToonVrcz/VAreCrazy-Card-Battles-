import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { migrateUp } from '../../db/migrate';
import { CardService } from '../../src/server/service';
import { Rooms } from '../../src/server/rooms';
import { Economy } from '../../src/server/economy';
import { TournamentAdmin } from '../../src/server/tournament-admin';
import { Tournaments } from '../../src/server/tournament';
import { seedPool, legalDeck } from './seed-pool';

const load = (f: string) => JSON.parse(readFileSync(`db/seed/${f}`, 'utf8'));

/** A migrated in-memory database with the seed cards, one super_admin, and `n` guest profiles that each own the Evolution forms (3 copies). */
export async function tournamentWorld(n: number) {
  const db = new PGlite(); await migrateUp(db);
  await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);   // preview headers need this flag (SEC-06)
  const svc = new CardService(db, '/tmp/vcz-test-storage');
  await svc.createUser('a@x.com', 'password123', 'super_admin');
  const admin = (await svc.login('a@x.com', 'password123')).user;
  for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, load(f));
  await db.query(`UPDATE cards SET status='published'`);   // the game plays published cards only
  const pool = seedPool(), deck = legalDeck(pool);
  const forms = [...pool.values()].filter(c => c.type === 'character' && (c.level ?? 0) > 15);
  const eco = new Economy(svc), players: { key: string; id: string; name: string }[] = [];
  for (let i = 0; i < n; i++) {
    const p = await eco.createProfile('P' + (i + 1)), id = await eco.resolveRequired(p.key);
    for (const f of forms) await db.query(`INSERT INTO player_cards(player_id,card_id,qty) VALUES ($1,$2,3) ON CONFLICT (player_id,card_id) DO UPDATE SET qty=3`, [id, f.id]);
    players.push({ key: p.key, id, name: 'P' + (i + 1) });
  }
  const ev = (lv: number) => forms.filter(c => c.level === lv).map(c => c.id);
  return { db, svc, admin, rooms: new Rooms(svc), eco, ta: new TournamentAdmin(svc), tour: new Tournaments(svc), players, deck, evo40: ev(40), evo70: ev(70), pool };
}
export type TWorld = Awaited<ReturnType<typeof tournamentWorld>>;

/** Creates a tournament and moves it to the given stage ('registration' | 'checkin'). */
export async function openTournament(w: TWorld, size: number, stage: 'registration' | 'checkin' = 'registration', config: unknown = {}) {
  const { id } = await w.ta.create(w.admin, { name: 'Cup', size, config });
  await w.ta.open(w.admin, id, 'registration');
  if (stage === 'checkin') await w.ta.open(w.admin, id, 'checkin');
  return id;
}
/** Registers the first `n` world players and checks them all in with the world's legal deck and no Evolution deck. */
export async function checkInAll(w: TWorld, id: string, n = w.players.length, evo: string[] = []) {
  for (const p of w.players.slice(0, n)) { await w.tour.register(p.key, id); await w.tour.checkIn(p.key, id, w.deck, evo); }
}
