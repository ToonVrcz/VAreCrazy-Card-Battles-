import { callerOf } from './caller.ts';
import { Analytics } from './analytics.ts';
import { CardService, AppError, can } from './service.ts';
import { GameData } from './gamedata.ts';
import { Economy } from './economy.ts';
import { Rooms } from './rooms.ts';
import { Campaign } from './campaign.ts';
import { Beta } from './beta.ts';
import { Features } from './features.ts';
import { Arena } from './arena.ts';
import { StoryDecks } from './story-decks.ts';
import { SharedDecks } from './shared-decks.ts';
import { GfxConfig } from './gfx-config.ts';
import { Balance } from './balance.ts';
import { Tournaments } from './tournament.ts';
import { TournamentAdmin } from './tournament-admin.ts';

const need = (u: any, p: string) => { if (!can(u, p)) throw new AppError(403, 'ไม่มีสิทธิ์: ' + p); };
export interface Rq { method: string; path: string; query: URLSearchParams; headers: Record<string, string | undefined>; body: () => Promise<Uint8Array | Buffer> }
// Flood limits identify the caller through callerOf() (see caller.ts for why those two headers).
export interface Rs { status: number; data: unknown; type: string }

/** Transport-independent API router (used by the Node dev server and the Supabase Edge Function). */
export async function dispatch(svc: CardService, rq: Rq): Promise<Rs> {
  const path = rq.path, m = rq.method, url = { searchParams: rq.query };
  const req = { headers: rq.headers }, res = null as any;
  const body = (_: any) => rq.body().then(b => Buffer.from(b));
  const send = (_r: any, status: number, data: unknown, type = 'application/json'): Rs => ({ status, data, type });
  try {
    let a: RegExpMatchArray | null;
      const token = (req.headers.authorization ?? '').replace(/^Bearer /, ''), pkey = (req.headers['x-player-key'] as string | undefined) || undefined;
      /** The caller's arena deck and partner, for a room with arena rules. */
      const arenaSeat = async (deck: unknown) => { if (!(await new Features(svc).open('arena', req.headers['x-arena-preview']))) throw new AppError(404, 'ลานประลองยังไม่เปิด'); return new Arena(svc).seat(pkey, deck); };
      // Public online-play endpoints (players are identified by a secret room token, not an admin login)
      if (path === '/api/play/rooms/quick' && m === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await new Rooms(svc).quick(b.deck, b.evo, pkey, callerOf(req.headers))); }
      if (path === '/api/play/rooms' && m === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 201, await new Rooms(svc).create(b.deck, b.evo, pkey, { name: b.name, public: b.public, turnSec: b.turnSec, caller: callerOf(req.headers), ...(b.mode === 'arena' ? { arena: await arenaSeat(b.arenaDeck) } : {}) })); }
      if (path === '/api/play/rooms/public' && m === 'GET') return send(res, 200, await new Rooms(svc).listPublic());
      // Guest profile, wallet and shop (Lv.40/70 cards)
      if (path === '/api/play/profile' && m === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); const c = callerOf(req.headers); return send(res, 201, await new Economy(svc).createProfile(b.name, c.client || undefined, c.peer || undefined)); }
      if (path === '/api/play/me' && m === 'GET') return send(res, 200, await new Economy(svc).me(pkey));
      if (path === '/api/play/profile' && m === 'PUT') return send(res, 200, await new Economy(svc).rename(pkey, JSON.parse((await body(req)).toString() || '{}').name));
      if (path === '/api/play/images' && m === 'GET') return send(res, 200, await new Economy(svc).siteImages());
      if (path === '/api/play/beta/join' && m === 'POST') return send(res, 200, await new Beta(svc).join(pkey, JSON.parse((await body(req)).toString() || '{}').token));
      if (path === '/api/play/beta' && m === 'GET') return send(res, 200, await new Beta(svc).check(String(url.searchParams.get('token') ?? '')));
      if (path === '/api/play/decks/shared' && m === 'GET') return send(res, 200, await new SharedDecks(svc).list(pkey, String(url.searchParams.get('sort') ?? 'new')));
      if (path === '/api/play/decks/shared' && m === 'POST') return send(res, 201, await new SharedDecks(svc).publish(pkey, JSON.parse((await body(req)).toString() || '{}')));
      if ((a = path.match(/^\/api\/play\/decks\/shared\/([0-9a-f-]{36})(\/copy)?$/i))) { if (a[2] && m === 'POST') return send(res, 200, await new SharedDecks(svc).copied(a[1])); if (!a[2] && m === 'DELETE') return send(res, 200, await new SharedDecks(svc).remove(pkey, a[1])); }
      if (path === '/api/play/avatars' && m === 'GET') return send(res, 200, await new Economy(svc).avatars());
      if ((path === '/api/profile/avatar' || path === '/api/play/profile/avatar') && m === 'PUT') return send(res, 200, await new Economy(svc).setAvatar(pkey, JSON.parse((await body(req)).toString() || '{}').avatarId));
      if (path === '/api/play/profile/picture' && m === 'POST') return send(res, 201, await new Economy(svc).uploadPicture(pkey, JSON.parse((await body(req)).toString() || '{}').data));
      if (path === '/api/play/ledger' && m === 'GET') return send(res, 200, await new Economy(svc).ledger(pkey, Number(url.searchParams.get('limit') ?? 50)));
      if (path === '/api/play/progress' && m === 'GET') return send(res, 200, await new Economy(svc).progress(pkey));
      if (path === '/api/play/track' && m === 'POST') { let b: any = {}; try { b = JSON.parse((await body(req)).toString() || '{}'); } catch { /* ignore */ } await new Analytics(svc).track(pkey, b); return send(res, 200, { ok: true }); }   // funnel events: fire-and-forget, never an error to the client
      if (path === '/api/play/feedback' && m === 'POST') return send(res, 201, await new Economy(svc).submitFeedback(pkey, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/play/ranking' && m === 'GET') return send(res, 200, await new Economy(svc).ranking(pkey, Number(url.searchParams.get('limit') ?? 50)));
      if (path === '/api/play/events' && m === 'GET') return send(res, 200, await new Economy(svc).events());
      if (path === '/api/play/first-win' && m === 'POST') return send(res, 200, await new Economy(svc).claimFirstWin(pkey));
      if (path === '/api/play/season' && m === 'GET') return send(res, 200, await new Economy(svc).season(pkey));
      if (path === '/api/play/season/claim' && m === 'POST') return send(res, 200, await new Economy(svc).claimSeason(pkey));
      if (path === '/api/play/login-bonus' && m === 'GET') return send(res, 200, await new Economy(svc).loginBonus(pkey));
      if (path === '/api/play/login-bonus/claim' && m === 'POST') return send(res, 200, await new Economy(svc).claimLogin(pkey));
      if (path === '/api/play/missions/claim' && m === 'POST') return send(res, 200, await new Economy(svc).claimMission(pkey, JSON.parse((await body(req)).toString() || '{}').id));
      if (path === '/api/play/matches' && m === 'GET') return send(res, 200, await new Economy(svc).matches(pkey, Number(url.searchParams.get('limit') ?? 30)));
      if (path === '/api/play/frames' && m === 'GET') return send(res, 200, await svc.publicFrames());
      if (path === '/api/play/fusion-pairs' && m === 'GET') return send(res, 200, { pairs: await new GameData(svc).fusionPairs() });
      if (path === '/api/play/gfx-config' && m === 'GET') return send(res, 200, await new GfxConfig(svc).get());
      if (path === '/api/play/config' && m === 'GET') return send(res, 200, await new GameData(svc).playConfig());
      if (path === '/api/play/features' && m === 'GET') return send(res, 200, await new Features(svc).publicFlags());
      if ((a = path.match(/^\/api\/play\/arena(?:\/(start|partner|battle|ready|match))?$/))) {   // Arena mode (ลานประลอง): own collection, partner, battles against the server bot
        if (!(await new Features(svc).open('arena', req.headers['x-arena-preview']))) return send(res, 404, { error: 'ลานประลองยังไม่เปิด' });
        const ar = new Arena(svc), b = m === 'GET' ? {} : JSON.parse((await body(req)).toString() || '{}');
        if (!a[1] && m === 'GET') return send(res, 200, await ar.state(pkey));
        if (a[1] === 'start' && m === 'POST') return send(res, 201, await ar.start(pkey));
        if (a[1] === 'partner' && m === 'PUT') return send(res, 200, await ar.setPartner(pkey, b.partner));
        if (a[1] === 'ready' && m === 'POST') return send(res, 200, await ar.ready(pkey));
        if (a[1] === 'battle' && m === 'POST') return send(res, 201, await ar.battle(pkey, b.deck));
        if (a[1] === 'match' && m === 'POST') return send(res, 201, await ar.match(pkey, b.deck));
      }
      if ((a = path.match(/^\/api\/play\/story(?:\/([a-z0-9-]+)(?:\/(duel|records|rare-draw|levels))?)?$/))) {   // Story Mode (campaign): list, one story, start a duel (then play it through /api/play/rooms/<code>)
        if (!(await new Features(svc).open('story', req.headers['x-story-preview']))) return send(res, 404, { error: 'Story Mode ยังไม่เปิด' });   // owner switch (Admin); the header lets the owner preview while it is OFF
        const camp = new Campaign(svc);
        if (!a[1] && m === 'GET') return send(res, 200, await camp.list(pkey));
        if (a[1] && !a[2] && m === 'GET') return send(res, 200, await camp.get(pkey, a[1], url.searchParams.get('level')));
        if (a[1] && a[2] === 'levels' && m === 'GET') return send(res, 200, await camp.levels(pkey, a[1]));
        if (a[1] && a[2] === 'records' && m === 'GET') return send(res, 200, await camp.records(pkey, a[1]));
        if (a[1] && a[2] === 'rare-draw' && m === 'GET') return send(res, 200, await camp.rareDraw(pkey, a[1], url.searchParams.get('level')));
        if (a[1] && a[2] === 'rare-draw' && m === 'POST') return send(res, 200, await camp.claimRareDraw(pkey, a[1], url.searchParams.get('level')));
        if (a[1] && a[2] === 'duel' && m === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 201, await camp.startDuel(pkey, a[1], String(b.duel ?? ''), b.deck, b.evo, b.level)); }
      }
      if ((a = path.match(/^\/api\/play\/tournaments(?:\/([^/]+)(?:\/(register|withdraw|checkin|deck|ready|my-match|host-start|host-cancel|bot-add|bot-remove|prize-cards|prizes))?)?$/))) {   // Tournaments: list, one tournament, register / check in / deck / ready, my match (games are played through /api/play/rooms/<code>)
        if (!(await new Features(svc).open('tournament', req.headers['x-tournament-preview']))) return send(res, 404, { error: 'ทัวร์นาเมนต์ยังไม่เปิด' });   // owner switch (Admin); the header lets the owner preview while it is OFF
        const tn = new Tournaments(svc);
        if (a[1] === 'hall' && !a[2] && m === 'GET') return send(res, 200, await tn.hall());   // Ranking hall of fame (places 1-3 of each season)
        if (a[1] === 'friendly' && !a[2] && m === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 201, await tn.createFriendly(pkey ?? '', b)); }   // a player opens a friendly room
        if (!a[1] && m === 'GET') return send(res, 200, await tn.list(pkey));
        if (a[1] && !a[2] && m === 'GET') return send(res, 200, await tn.get(pkey, a[1]));
        if (a[1] && a[2] === 'prize-cards' && m === 'GET') return send(res, 200, await tn.prizeCards(pkey ?? '', a[1]));
        if (a[1] && a[2] === 'my-match' && m === 'GET') return send(res, 200, { ...(await tn.myMatch(pkey ?? '', a[1])), now: Date.now() });   // now: lets the client correct its clock for the countdown
        if (a[1] && m === 'POST') {
          if (a[2] === 'register') return send(res, 200, await tn.register(pkey ?? '', a[1]));
          if (a[2] === 'withdraw') return send(res, 200, await tn.withdraw(pkey ?? '', a[1]));
          if (a[2] === 'ready') return send(res, 200, await tn.ready(pkey ?? '', a[1]));
          if (a[2] === 'host-start') return send(res, 200, await tn.hostStart(pkey ?? '', a[1]));
          if (a[2] === 'bot-add') return send(res, 200, await tn.addBot(pkey ?? '', a[1], JSON.parse((await body(req)).toString() || '{}')));
          if (a[2] === 'bot-remove') return send(res, 200, await tn.removeBot(pkey ?? '', a[1], JSON.parse((await body(req)).toString() || '{}').name));
          if (a[2] === 'prizes') return send(res, 200, await tn.setPrizes(pkey ?? '', a[1], JSON.parse((await body(req)).toString() || '{}').cards));
          if (a[2] === 'host-cancel') return send(res, 200, await tn.hostCancel(pkey ?? '', a[1]));
          if (a[2] === 'checkin' || a[2] === 'deck') { const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, a[2] === 'checkin' ? await tn.checkIn(pkey ?? '', a[1], b.deck, b.evo) : await tn.setDeck(pkey ?? '', a[1], b.deck, b.evo)); }
        }
      }
      if (path === '/api/play/shop' && m === 'GET') return send(res, 200, await new Economy(svc).shop(pkey));
      if (path === '/api/play/draw' && m === 'GET') return send(res, 200, await new Economy(svc).drawInfo(pkey));
      if (path === '/api/play/draw' && m === 'POST') return send(res, 200, await (async () => { const b = JSON.parse((await body(req)).toString() || '{}'); return new Economy(svc).draw(pkey, b.times, b.free === true, b.pack, b.pay); })());
      if (path === '/api/play/shop/buy' && m === 'POST') return send(res, 200, await new Economy(svc).buy(pkey, JSON.parse((await body(req)).toString() || '{}').cardId));
      if ((a = path.match(/^\/api\/play\/rooms\/([A-Za-z0-9]{5})(?:\/(join|act|leave|ready|start|kick|spectate|emote|rematch))?$/))) {
        const rooms = new Rooms(svc);
        if (a[2] === 'join' && m === 'POST') { const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await rooms.join(a[1], b.deck, b.evo, pkey, (await rooms.modeOf(a[1])) === 'arena' ? await arenaSeat(b.arenaDeck) : undefined)); }
        if (a[2] === 'ready' && m === 'POST') return send(res, 200, await rooms.ready(a[1], token, JSON.parse((await body(req)).toString() || '{}').ready));
        if (a[2] === 'start' && m === 'POST') return send(res, 200, await rooms.start(a[1], token));
        if (a[2] === 'kick' && m === 'POST') return send(res, 200, await rooms.kick(a[1], token, JSON.parse((await body(req)).toString() || '{}').target));
        if (a[2] === 'spectate' && m === 'POST') return send(res, 200, await rooms.spectate(a[1]));
        if (a[2] === 'leave' && m === 'POST') return send(res, 200, await rooms.leave(a[1], token));
        if (a[2] === 'rematch' && m === 'POST') return send(res, 200, await rooms.rematch(a[1], token, JSON.parse((await body(req)).toString() || '{}').accept));
        if (a[2] === 'emote' && m === 'POST') return send(res, 200, await rooms.emote(a[1], token, JSON.parse((await body(req)).toString() || '{}').id));
        if (a[2] === 'act' && m === 'POST') return send(res, 200, await rooms.act(a[1], token, JSON.parse((await body(req)).toString() || '{}').action));
        if (!a[2] && m === 'GET') return send(res, 200, await rooms.view(a[1], token, Number(url.searchParams.get('since') ?? -1)));
      }
      if (path === '/api/login' && m === 'POST') {
        const b = JSON.parse((await body(req)).toString() || '{}');
        return send(res, 200, await svc.login(String(b.email ?? ''), String(b.password ?? ''), callerOf(req.headers)));
      }
      const u = await svc.auth(token);
      let pm: RegExpMatchArray | null;
      if ((pm = path.match(/^\/api\/admin\/players\/([\w-]+)$/)) && m === 'PUT') { need(u, 'users'); const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await new Economy(svc).adminModerate(pm[1], b)); }
      if (path === '/api/admin/economy' && m === 'GET') { need(u, 'users'); const e = new Economy(svc); return send(res, 200, { players: await e.adminPlayers(), prices: await e.prices(), signatures: await e.adminSignatures() }); }
      if (path === '/api/admin/economy/grant' && m === 'POST') { need(u, 'users'); const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await new Economy(svc).adminGrant(String(b.playerId ?? ''), Number(b.points ?? 0), Number(b.vrcoin ?? 0), b.note)); }
      if (path === '/api/admin/economy/price' && m === 'PUT') { need(u, 'users'); const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await new Economy(svc).adminSetPrice(Number(b.level), String(b.currency), Number(b.price))); }
      if (path === '/api/admin/economy/signature-price' && m === 'PUT') { need(u, 'users'); const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await new Economy(svc).adminSetSignaturePrice(String(b.id ?? ''), b.price === null || b.price === '' || b.price === undefined ? null : Number(b.price))); }
      if (path === '/api/admin/economy/price' && m === 'DELETE') { need(u, 'users'); const b = JSON.parse((await body(req)).toString() || '{}'); return send(res, 200, await new Economy(svc).adminRemovePrice(Number(b.level))); }
      if (path === '/api/admin/gfx-config' && m === 'GET') { need(u, 'users'); return send(res, 200, await new GfxConfig(svc).get()); }
      if (path === '/api/admin/gfx-config' && m === 'PUT') return send(res, 200, await new GfxConfig(svc).put(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/shared-decks' && m === 'GET') return send(res, 200, await new SharedDecks(svc).adminList(u));
      if ((a = path.match(/^\/api\/admin\/shared-decks\/([0-9a-f-]{36})$/i)) && m === 'PUT') return send(res, 200, await new SharedDecks(svc).moderate(u, a[1], JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/balance' && m === 'GET') return send(res, 200, await new Balance(svc).list(u, String(url.searchParams.get('kind') || 'l15')));
      if ((a = path.match(/^\/api\/admin\/balance\/([\w-]+)\/stats$/)) && m === 'PUT') return send(res, 200, await new Balance(svc).setStats(u, a[1], JSON.parse((await body(req)).toString() || '{}')));
      if ((a = path.match(/^\/api\/admin\/balance\/([\w-]+)\/simulate$/)) && m === 'POST') return send(res, 200, await new Balance(svc).simulate(u, a[1], Number(JSON.parse((await body(req)).toString() || '{}').games)));
      if (path === '/api/admin/beta' && m === 'GET') return send(res, 200, await new Beta(svc).status(u));
      if (path === '/api/admin/beta' && m === 'PUT') return send(res, 200, await new Beta(svc).set(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/story-decks' && m === 'GET') return send(res, 200, await new StoryDecks(svc).list(u));
      { const sd = path.match(/^\/api\/admin\/story-decks\/([a-z0-9-]+)$/);
        if (sd && m === 'PUT') return send(res, 200, await new StoryDecks(svc).save(u, sd[1], JSON.parse((await body(req)).toString() || '{}')));
        if (sd && m === 'DELETE') return send(res, 200, await new StoryDecks(svc).remove(u, sd[1])); }
      if (path === '/api/admin/tournament-flag' && m === 'GET') return send(res, 200, await new Features(svc).tournamentStatus(u));
      if (path === '/api/admin/tournament-flag' && m === 'PUT') return send(res, 200, await new Features(svc).setTournament(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/tournaments' && m === 'GET') return send(res, 200, await new TournamentAdmin(svc).list(u));
      if (path === '/api/admin/tournaments' && m === 'POST') return send(res, 201, await new TournamentAdmin(svc).create(u, JSON.parse((await body(req)).toString() || '{}')));
      if ((a = path.match(/^\/api\/admin\/tournaments\/([^/]+)(?:\/(open|start|cancel|remove|dq|entries|live))?$/))) {
        const ta = new TournamentAdmin(svc);
        if (!a[2] && m === 'GET') return send(res, 200, await ta.get(u, a[1]));
        if (!a[2] && m === 'PUT') return send(res, 200, await ta.update(u, a[1], JSON.parse((await body(req)).toString() || '{}')));
        if (a[2] === 'entries' && m === 'GET') return send(res, 200, { entries: await ta.entries(u, a[1]) });
        if (a[2] === 'live' && m === 'GET') return send(res, 200, await ta.live(u, a[1]));
        if (a[2] === 'cancel' && m === 'POST') return send(res, 200, await ta.cancel(u, a[1]));
        if (a[2] && m === 'POST') {
          const b = JSON.parse((await body(req)).toString() || '{}');
          if (a[2] === 'open') return send(res, 200, await ta.open(u, a[1], b.stage));
          if (a[2] === 'start') return send(res, 200, await ta.start(u, a[1], { drop: b.drop }));
          if (a[2] === 'remove') return send(res, 200, await ta.remove(u, a[1], String(b.playerId ?? '')));
          if (a[2] === 'dq') return send(res, 200, await ta.disqualify(u, a[1], String(b.playerId ?? '')));
        }
      }
      if ((a = path.match(/^\/api\/admin\/tournament-matches\/([^/]+)\/(result|extend)$/)) && m === 'POST') {
        const b = JSON.parse((await body(req)).toString() || '{}'), ta = new TournamentAdmin(svc);
        return send(res, 200, a[2] === 'result' ? await ta.setResult(u, a[1], String(b.winnerPlayerId ?? '')) : await ta.extend(u, a[1], Number(b.seconds)));
      }
      if (path === '/api/admin/story' && m === 'GET') return send(res, 200, await new Features(svc).storyStatus(u));
      if (path === '/api/admin/story' && m === 'PUT') return send(res, 200, await new Features(svc).setStory(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/adventure' && m === 'GET') return send(res, 200, await new Features(svc).adventureStatus(u));
      if (path === '/api/admin/adventure' && m === 'PUT') return send(res, 200, await new Features(svc).setAdventure(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/arena' && m === 'GET') return send(res, 200, await new Features(svc).arenaStatus(u));
      if (path === '/api/admin/arena' && m === 'PUT') return send(res, 200, await new Features(svc).setArena(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/admin/season-rewards' && m === 'GET') return send(res, 200, await new Features(svc).seasonRewardsStatus(u));
      if (path === '/api/admin/season-rewards' && m === 'PUT') return send(res, 200, await new Features(svc).setSeasonRewards(u, JSON.parse((await body(req)).toString() || '{}')));
      if (path === '/api/me') return send(res, 200, u);
      if (path === '/api/logout' && m === 'POST') { await svc.logout(token); return send(res, 200, { ok: true }); }
      if (path === '/api/cards' && m === 'GET') return send(res, 200, await svc.listCards(u, { status: url.searchParams.get('status') || undefined, q: url.searchParams.get('q') || undefined }));
      if (path === '/api/cards' && m === 'POST') return send(res, 201, await svc.saveCard(u, JSON.parse((await body(req)).toString())));
      if ((a = path.match(/^\/api\/cards\/([\w-]+)$/))) {
        if (m === 'GET') return send(res, 200, await svc.getCard(u, a[1]));
        if (m === 'PUT') return send(res, 200, await svc.saveCard(u, JSON.parse((await body(req)).toString()), a[1]));
        if (m === 'DELETE') return send(res, 200, await svc.deleteCard(u, a[1]));
      }
      if ((a = path.match(/^\/api\/cards\/([\w-]+)\/support$/)) && m === 'PUT')
        return send(res, 200, await svc.saveSupport(u, a[1], JSON.parse((await body(req)).toString())));
      if ((a = path.match(/^\/api\/cards\/([\w-]+)\/status$/)) && m === 'POST')
        return send(res, 200, await svc.transition(u, a[1], JSON.parse((await body(req)).toString()).to));
      if (path === '/api/media' && m === 'POST') {
        const mode = req.headers['x-render-mode'] === 'full' ? 'full' : 'art_only';
        return send(res, 201, await svc.uploadMedia(u, String(req.headers['x-filename'] ?? 'file'), String(req.headers['content-type'] ?? ''), await body(req), mode));
      }
      if (path === '/api/feedback' && m === 'GET') return send(res, 200, await svc.listFeedback(u));
      if ((a = path.match(/^\/api\/feedback\/([0-9a-f-]{36})$/i))) {
        if (m === 'PUT') return send(res, 200, await svc.setFeedbackStatus(u, a[1], JSON.parse((await body(req)).toString())));
        if (m === 'DELETE') return send(res, 200, await svc.deleteFeedback(u, a[1]));
      }
      if (path === '/api/events' && m === 'GET') return send(res, 200, await svc.listEvents(u));
      if (path === '/api/events' && m === 'POST') return send(res, 201, await svc.addEvent(u, JSON.parse((await body(req)).toString())));
      if ((a = path.match(/^\/api\/events\/([0-9a-f-]{36})$/i))) {
        if (m === 'PUT') return send(res, 200, await svc.updateEvent(u, a[1], JSON.parse((await body(req)).toString())));
        if (m === 'DELETE') return send(res, 200, await svc.deleteEvent(u, a[1]));
      }
      if (path === '/api/avatars' && m === 'GET') return send(res, 200, await svc.listAvatars(u));
      if (path === '/api/avatars' && m === 'POST') return send(res, 201, await svc.addAvatar(u, JSON.parse((await body(req)).toString())));
      if (path === '/api/avatars/sync-cards' && m === 'POST') return send(res, 200, await svc.syncCardAvatars(u));
      if ((a = path.match(/^\/api\/avatars\/([0-9a-f-]{36})$/i))) {
        if (m === 'PUT') return send(res, 200, await svc.updateAvatar(u, a[1], JSON.parse((await body(req)).toString())));
        if (m === 'DELETE') return send(res, 200, await svc.deleteAvatar(u, a[1]));
      }
      if (path === '/api/site-images' && m === 'GET') return send(res, 200, await svc.listSiteImages(u));
      if ((a = path.match(/^\/api\/site-images\/([a-z0-9_]+)$/))) {
        if (m === 'PUT') return send(res, 200, await svc.setSiteImage(u, a[1], JSON.parse((await body(req)).toString())));
        if (m === 'DELETE') return send(res, 200, await svc.deleteSiteImage(u, a[1]));
      }
      if (path === '/api/frames' && m === 'GET') return send(res, 200, await svc.listFrames(u));
      if ((a = path.match(/^\/api\/frames\/([\w:-]+)$/))) {
        if (m === 'PUT') return send(res, 200, await svc.setFrame(u, a[1], JSON.parse((await body(req)).toString()).media_id));
        if (m === 'DELETE') return send(res, 200, await svc.deleteFrame(u, a[1]));
      }
      if (path === '/api/export.json') return send(res, 200, await svc.exportJSON(u));
      if (path === '/api/export.csv') return send(res, 200, await svc.exportCSV(u), 'text/csv; charset=utf-8');
      if (path === '/api/import' && m === 'POST') {
        const text = (await body(req)).toString();
        const items = String(req.headers['content-type']).includes('csv') ? CardService.parseCSV(text) : JSON.parse(text);
        if (!Array.isArray(items)) throw new AppError(400, 'ต้องเป็นอาร์เรย์ของการ์ด');
        const dry = url.searchParams.get('dry') === '1', r: any = await svc.importCards(u, items, dry);
        if (r.ok && !dry) { const me = await new GameData(svc).applyImportMeta(u, items); if (me.length) r.meta_errors = me; }
        return send(res, 200, r);
      }
      if (path === '/api/users' && m === 'GET') return send(res, 200, await svc.listUsers(u));
      if (path === '/api/users' && m === 'POST') {
        const b = JSON.parse((await body(req)).toString());
        return send(res, 201, { id: await svc.adminCreateUser(u, b.email, b.password, b.role) });
      }
      if ((a = path.match(/^\/api\/users\/([\w-]+)$/)) && m === 'PUT') {
        await svc.updateUser(u, a[1], JSON.parse((await body(req)).toString())); return send(res, 200, { ok: true });
      }
      if ((a = path.match(/^\/api\/users\/([\w-]+)\/password$/)) && m === 'POST') {
        await svc.resetPassword(u, a[1], JSON.parse((await body(req)).toString()).password); return send(res, 200, { ok: true });
      }
      if (path === '/api/me/password' && m === 'POST') {
        const b = JSON.parse((await body(req)).toString());
        await svc.changeOwnPassword(u, b.old, b.new, token); return send(res, 200, { ok: true });
      }
      const g = new GameData(svc), jb = async () => JSON.parse((await body(req)).toString() || '{}');
      if (path === '/api/rules' && m === 'GET') return send(res, 200, await g.rules(u));
      if ((a = path.match(/^\/api\/rules\/([\w-]+)$/)) && m === 'PUT') { const b = await jb(); return send(res, 200, await g.setRule(u, a[1], b.value, b.status)); }
      if (path === '/api/affiliations' && m === 'GET') return send(res, 200, await g.affiliations(u));
      if (path === '/api/affiliations' && m === 'POST') return send(res, 200, await g.upsertAffiliation(u, await jb()));
      if (path === '/api/synergy-skills' && m === 'PUT') return send(res, 200, await g.setSkill(u, await jb()));
      if (path === '/api/synergies' && m === 'POST') return send(res, 200, await g.upsertSynergy(u, await jb()));
      if ((a = path.match(/^\/api\/synergies\/([\w-]+)$/)) && m === 'DELETE') return send(res, 200, await g.deleteSynergy(u, a[1]));
      if (path === '/api/genders' && m === 'POST') return send(res, 200, await g.upsertGender(u, await jb()));
      if (path === '/api/genders') return send(res, 200, await g.taxValues(u, 'gender'));
      if ((a = path.match(/^\/api\/cards\/([\w-]+)\/meta$/))) return send(res, 200, m === 'PUT' ? await g.setCardMeta(u, a[1], await jb()) : await g.cardMeta(u, a[1]));
      if (path === '/api/stories' && m === 'GET') return send(res, 200, await g.stories(u));
      if (path === '/api/stories' && m === 'POST') return send(res, 200, await g.upsertStory(u, await jb()));
      if ((a = path.match(/^\/api\/stories\/([\w-]+)$/)) && m === 'DELETE') return send(res, 200, await g.deleteStory(u, a[1]));
      if (path === '/api/fusion' && m === 'GET') return send(res, 200, await g.fusionRecipes(u));
      if (path === '/api/fusion' && m === 'POST') return send(res, 200, await g.upsertRecipe(u, await jb()));
      if ((a = path.match(/^\/api\/fusion\/([\w-]+)$/)) && m === 'DELETE') return send(res, 200, await g.deleteRecipe(u, a[1]));
      if (path === '/api/fusion/check' && m === 'POST') { const b = await jb(); return send(res, 200, await g.validateFusion(b.recipe, b.materials ?? [])); }
      if (path === '/api/deck/check' && m === 'POST') { need(u, 'read'); return send(res, 200, await g.validateDeck((await jb()).cards ?? [])); }
      if (path === '/api/bonus' && m === 'POST') { const b = await jb(); return send(res, 200, { synergy: await g.synergyBonus(b.cards ?? []), story: await g.storyBonus(b.cards ?? []), story_links: await g.storyLinkBonus(b.cards ?? []) }); }
      if (path === '/api/chains') return send(res, 200, await g.chains(u));
      if (path === '/api/fusion/pair' && m === 'POST') { const b = await jb(); return send(res, 200, await g.fusionPair(!!b.spell, b.a, b.b, b.hand ?? [])); }
      if (path === '/api/audit') return send(res, 200, await svc.auditLog(u));
      return send(res, 404, { error: 'ไม่พบ endpoint' });
  } catch (e: any) {
    if (e instanceof AppError) return send(res, e.code, { error: e.message });
    if (e instanceof SyntaxError) return send(res, 400, { error: 'JSON ไม่ถูกต้อง' });
    console.error(e); return send(res, 500, { error: 'เกิดข้อผิดพลาดในเซิร์ฟเวอร์' });
  }
}
