// Local server for the browser playtest (scripts/playtest-e2e.cjs). In-memory database, every seed card imported, and the same
// /play -> play.html rewrite that vercel.json does in production. Nothing here touches Supabase or any real data.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { migrateUp } from '../db/migrate.ts';
import { CardService } from '../src/server/service.ts';
import { makeHandler } from '../src/server/http.ts';

const db = new PGlite(); await migrateUp(db);
await db.query(`INSERT INTO feature_flags(key, enabled) VALUES ('preview', true)`);   // e2e scripts open closed modes with ?story=1 / ?tournament=1
const svc = new CardService(db, process.env.E2E_STORAGE ?? '/tmp/vcz-e2e-storage');
await svc.createUser('e2e@local', 'e2e-password-123', 'super_admin');
const admin = (await svc.login('e2e@local', 'e2e-password-123')).user;
for (const f of ['toon-cards.json', 'support-cards.json', 'spell-cards.json', 'trap-cards.json']) await svc.importCards(admin, JSON.parse(readFileSync(`db/seed/${f}`, 'utf8')));
// the game plays published cards only; back in Draft they stay in the game (their published version) and the CMS checks can edit them
await db.exec(`UPDATE cards SET status='published' WHERE support IS NULL; UPDATE cards SET status='draft' WHERE support IS NULL`);
if (process.env.E2E_SIGNATURE) { await db.exec(readFileSync('db/seed/signature-cards.sql', 'utf8')); await db.exec(readFileSync('db/seed/element-cards.sql', 'utf8')); await db.exec(readFileSync('db/seed/signature-cards-b.sql', 'utf8')); await db.exec(readFileSync('db/seed/counter-trap.sql', 'utf8')); await db.exec(readFileSync('db/seed/draw-cards.sql', 'utf8')); await db.exec(readFileSync('db/migrations/066_draw_power_tiers.up.sql', 'utf8')); }   // opt-in: the 39 Signature draft cards
if (process.env.E2E_SIGNATURE_PUBLISHED) await db.exec("UPDATE cards SET status='published' WHERE support IS NOT NULL");   // opt-in: shop test needs them published
if (process.env.E2E_EPIC) await db.exec(`UPDATE cards SET draw_tier='epic' WHERE character_id IN (SELECT character_id FROM cards WHERE card_type='spell' AND support IS NULL ORDER BY character_id LIMIT 3);
  CREATE FUNCTION e2e_epic() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN INSERT INTO player_cards(player_id,card_id,qty) SELECT NEW.id, character_id, 2 FROM cards WHERE draw_tier='epic'; RETURN NEW; END $f$;
  CREATE TRIGGER e2e_epic AFTER INSERT ON players FOR EACH ROW WHEN (NOT NEW.is_bot) EXECUTE FUNCTION e2e_epic();`);   // opt-in: every new profile owns Epic cards (card-prize test)
if (process.env.E2E_ARENA) await db.exec(`UPDATE cards SET status='published', in_draw=true WHERE support IS NULL AND (card_type IN ('spell','trap') OR (card_type='character' AND level=15))`);   // opt-in: ลานประลอง needs published cards
if (process.env.E2E_ARENA === 'open') await db.exec(`INSERT INTO feature_flags(key, enabled) VALUES ('arena', true)`);   // switch ON: new accounts are arena-only
const handler = makeHandler(svc), port = Number(process.env.PORT ?? 8791);
// Phones held upright get the "rotate your phone" cover (2026-12-21), which would swallow every click of the portrait e2e scripts.
// The game has a "use portrait for now" choice; choose it for them here. Set E2E_ROTATE=1 to test the cover itself.
const PORTRAIT = "<script>try{localStorage.setItem('vcz_portrait','1')}catch(e){}</script>";
createServer((req, res) => { req.url = req.url!.replace(/^\/play(?=[?#]|$)/, '/play.html');
  if (!process.env.E2E_ROTATE && /^\/play\.html([?#]|$)/.test(req.url)) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(readFileSync('public/play.html', 'utf8').replace('<head>', '<head>' + PORTRAIT)); }
  return handler(req, res); })
  .listen(port, '127.0.0.1', () => console.log(`READY ${port}`));
