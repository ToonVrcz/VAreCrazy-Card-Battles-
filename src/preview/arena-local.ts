// PREVIEW BRANCH ONLY, never merge. Plays ลานประลอง entirely in the browser (collection in localStorage, bot in the page),
// so the owner can try it before the server knows the mode. Everything else still goes to the normal API. No real cards or Point.
import { createGame, act, ultEffect, type Game, type CardDef } from '../engine/game.ts';
import { viewFor } from '../engine/deck-view.ts';
import { DEFAULT_CONFIG } from '../engine/config.ts';
import { forfeit, needsTick, tickRoom, turnLen, newMeta } from '../engine/turn-timer.ts';
import { advanceBot } from '../server/campaign-bot.ts';
import { arenaPick, ARENA_MAX, arenaDeckProblem } from '../engine/arena-deck.ts';
// the live tiers, copied from the database for this preview (2026-12-28)
const TIER: Record<string, string> = {};
const put2 = (t: string, ids: string) => ids.split(' ').forEach(i => { TIER[i] = t; });
put2('uncommon', 'ALPHA-MOTHER-015 ASUNA-015 BAMMIE-015 BOBO-015 CLOAKED-COPTER-015 COPTER-015 CUTIE-015 GOD-WA-015 I-M-GRAPE-015 JAOJAY-015 LEON-S-KENNEDY-015 MOONFANG-015 NORMAN-015 NOTE-015 OUFILLING-015 PIKACHU-015 SKYMOON-015 SKYRA-015 TEE-015 THAI26-015 SPL-001 SPL-005 SPL-008 SPL-010 SPL-049 SPL-053 SPL-056 SPL-058 SPL-061 SPL-066 SPL-070 SPL-071 SPL-082 SPL-085 SPL-086 TRP-002 TRP-003 TRP-004 TRP-005 TRP-038 TRP-041 TRP-042 TRP-043 TRP-053 TRP-056 TRP-072 TRP-073');
put2('rare', 'BADGUY-015 DNMAN-015 LALAPING-015 LUCKY-015 NONG-TAENGMO-015 POINT-015 SATOSHI-015 SMILE-015 SOMYES-015 ZEESKY-015 SPL-007 SPL-080 SPL-081 TRP-001 TRP-008 TRP-009 TRP-069 TRP-070');
put2('epic', 'SPL-059 SPL-062 SPL-064 SPL-068 SPL-069 TRP-045 TRP-054 TRP-055');
put2('legendary', 'SPL-046 SPL-047 TRP-036');
const tc = (ids: string[]) => ids.map(id => ({ id, tier: TIER[id] ?? 'common' }));
declare const VCZE: any;
void arenaDeckProblem;
const KEY = 'vcz_prev_arena4', RK = KEY + '_room', CODE = 'ARPRE';
try { localStorage.setItem('vcz_arena_on', '1'); } catch { /* private mode */ }
const defs: CardDef[] = VCZE.defs, BY = new Map(defs.map(d => [d.id, d]));
const chars = defs.filter(d => d.type === 'character' && d.level === 15).map(d => d.id);
const support = defs.filter((d: any) => (d.type === 'spell' || d.type === 'trap') && !(d.support && (d.support.link || (d.support.ops ?? []).some((o: any) => o.op === 'board_element'))) && !/evolution|วิวัฒนาการ/i.test(d.text ?? '')).map(d => d.id);
type Save = { war?: boolean; points?: number; partner: string | null; cards: Record<string, number> };
const load = (): Save => { try { const j = JSON.parse(localStorage.getItem(KEY) || ''); if (j && j.cards) return j; } catch { /* first visit */ } return { partner: null, cards: {} }; };
const put = (s: Save) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
class Err extends Error { constructor(public status: number, m: string) { super(m); } }
const mix = <T,>(a: T[]) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const expand = (o: Record<string, number>) => Object.entries(o).flatMap(([id, n]) => Array(n).fill(id) as string[]);
const ownedChars = (s: Save) => chars.filter(id => s.cards[id]);
const state = (s: Save) => ({ freeBase: false, points: s.points ?? 300, price: 100, started: !!s.partner, partner: s.partner, characters: chars, owned: ownedChars(s), cards: expand(s.cards) });
function start(b: any) {
  const s = load(); if (s.partner) throw new Err(409, 'เริ่มลานประลองไปแล้ว');
  b = { partner: arenaPick(tc(chars), 1, Math.random, ARENA_MAX.characters)[0] };
  const got: Record<string, number> = {};
  for (const id of arenaPick(tc(chars.filter(id => id !== b.partner)), 15, Math.random, ARENA_MAX.characters)) got[id] = 1;
  got[b.partner] = 1;
  for (const id of arenaPick(tc(support), 24, Math.random, ARENA_MAX.support)) got[id] = (got[id] ?? 0) + 1;
  const cards = expand(got);
  put({ partner: b.partner, cards: got }); return { ok: true, partner: b.partner, cards };
}
function deck(c: string[], sup: string[]) {
  const d = [...c.slice(0, 22), ...sup.slice(0, 40 - Math.min(22, c.length))];
  for (const x of c.slice(22)) if (d.length < 40) d.push(x);
  for (let i = 0; d.length < 40 && i < c.length * 2; i++) d.push(c[i % c.length]);
  return d.map(id => ({ ...BY.get(id)! }));
}
let R: any = null;
const keep = () => { try { sessionStorage.setItem(RK, JSON.stringify(R)); } catch { /* full */ } };
function battle(b: any = {}) {
  const s = load(); if (!s.partner) throw new Err(409, 'ยังไม่ได้เริ่มลานประลอง');
  const cfg = { ...structuredClone(DEFAULT_CONFIG), elements: {}, synergy: { cap: { hp: 0, def: 0, atk: 0 }, groups: {}, members: {} }, fusionAny: null } as any;
  const team = (ids: string[]) => mix(arenaPick(tc(ids), Math.min(22, ids.length), Math.random, { ...ARENA_MAX.characters, max: { rare: 3 } }));
  const mine = b.deck ? b.deck.map((id: string) => ({ ...BY.get(id)! })) : deck(team(ownedChars(s).filter(id => id !== s.partner)), mix(expand(s.cards).filter(id => support.includes(id))));
  let g: Game = createGame([mix(mine), mix(deck(team(chars), mix(arenaPick(tc(support), 18, Math.random, ARENA_MAX.support))))], Math.floor(Math.random() * 1e9), (Math.random() < .5 ? 0 : 1) as any, { interactive: true, manualSkill: true, cfg });
  const p = BY.get(s.partner)!; g.players[0].partner = { id: p.id, name: p.chainName ?? p.name, effect: ultEffect(p), points: 0 };
  const now = Date.now(), meta: any = { ...newMeta(now), arena: { partner: s.partner } };
  g = advanceBot(g, meta, now); R = { token: 'preview', version: 1, g, meta }; settle(); keep(); return { code: CODE, token: R.token, seat: 0 };
}
function shop() {
  const s = load(), pts = s.points ?? 300; if (pts < 100) throw new Err(409, 'Point ไม่พอ (พรีวิวให้ 300)');
  const open = [...chars.filter(id => !s.cards[id]), ...support.filter(id => (s.cards[id] ?? 0) < 3)], id = arenaPick(tc(open), 1, Math.random, { max: {}, copies: {} })[0];
  s.cards[id] = (s.cards[id] ?? 0) + 1; s.points = pts - 100; put(s); return { card: { id, name: BY.get(id)!.chainName ?? BY.get(id)!.name, tier: 'common' }, points: s.points };
}
function settle() {
  const { g, meta } = R; if (g.winner === null || meta.arenaResult) return;
  if (g.winner !== 0) { meta.arenaResult = { won: false }; return; }
  const s = load(), id = arenaPick(tc(chars), 1, Math.random, ARENA_MAX.characters)[0], dup = !!s.cards[id]; if (!dup) { s.cards[id] = 1; put(s); }
  const gain = 10; { const s2 = load(); s2.points = (s2.points ?? 300) + gain; put(s2); }
  meta.arenaResult = { won: true, points: gain, card: { id, name: BY.get(id)!.chainName ?? BY.get(id)!.name, tier: 'common', dup, refund: dup ? 10 : 0 } };
}
function view(since = -1) {
  const now = Date.now(), { meta } = R;
  if (R.g.winner === null) { meta.seen = [now, now]; if (needsTick(R.g, meta, 0, now)) { const t = tickRoom(R.g, meta, 0, now); R.g = advanceBot(t.game, meta, now); if (t.changed) R.version++; settle(); keep(); } }
  const done = R.g.winner !== null;
  const base: any = { status: done ? 'finished' : 'playing', seat: 0, version: R.version, serverNow: now, deadline: meta.deadline ?? null, arena: meta.arenaResult ? { result: meta.arenaResult } : {} };
  if (done) Object.assign(base, { endReason: meta.endReason ?? null, forfeitedYou: meta.forfeit === undefined || meta.forfeit === null ? null : meta.forfeit === 0, reward: null, rematch: { you: false, opp: false, declined: false } });
  return since === R.version ? { ...base, unchanged: true } : { ...base, avatars: [null, null], game: JSON.parse(JSON.stringify(viewFor(R.g, 0))) };
}
function room(path: string, q: URLSearchParams, b: any) {
  if (!R) { try { R = JSON.parse(sessionStorage.getItem(RK) || 'null'); } catch { R = null; } } if (!R) throw new Err(404, 'ไม่พบห้องนี้');
  if (path === '') return view(Number(q.get('since') ?? -1));
  if (path === '/leave') { if (R.g.winner === null) { forfeit(R.g, 0, 'left', R.meta); R.version++; settle(); keep(); } return { ok: true }; }
  if (path === '/act') {
    if (R.g.winner !== null) throw new Err(409, 'เกมจบแล้ว'); if ((R.g.pending ? R.g.pending.responder : R.g.active) !== 0) throw new Err(409, 'ยังไม่ถึงตาของคุณ');
    try { R.g = act(R.g, b.action); } catch (e: any) { throw new Err(400, e.message); }
    const now = Date.now(); R.meta.misses[0] = 0; R.meta.deadline = R.g.winner !== null ? null : now + turnLen(R.meta); R.version++; R.g = advanceBot(R.g, R.meta, now); settle(); keep();
    return { ok: true, version: R.version, view: view() };
  }
  return { ok: true };
}
const real = window.fetch.bind(window);
window.fetch = async (input: any, init: any = {}) => {
  const u = new URL(typeof input === 'string' ? input : input.url, location.href), p = u.pathname, json = (x: any, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json' } });
  if (!p.startsWith('/api/play/arena') && !p.startsWith('/api/play/rooms/' + CODE) && !p.startsWith('/api/play/rooms/ARWAIT') && p !== '/api/play/me') return real(input, init);
  if (p === '/api/play/me') {   // the preview shows what a brand new player sees: only the arena cards
    const r = await real(input, init), m: any = await r.json().catch(() => ({})), s = load();
    return json({ ...m, freeBase: false, warReady: !!s.war, inventory: s.cards, points: s.points ?? 300 }, r.status);
  }
  try {
    const b = init.body ? JSON.parse(init.body) : {};
    if (p === '/api/play/arena') return json(state(load()));
    if (p === '/api/play/arena/start') return json(start(b), 201);
    if (p === '/api/play/arena/partner') { put({ ...load(), partner: b.partner }); return json({ ok: true }); }
    if (p === '/api/play/arena/battle') return json(battle(b), 201);
    if (p === '/api/play/arena/shop') return json(shop(), 201);
    if (p === '/api/play/arena/ready') { put({ ...load(), war: true }); return json({ ok: true }); }
    if (p === '/api/play/arena/match') return json({ code: 'ARWAIT', token: 'preview', seat: 0, matched: false }, 201);
    if (p.startsWith('/api/play/rooms/ARWAIT')) return json(p.endsWith('/leave') ? { ok: true } : { status: 'waiting', seat: 0, version: 1 });
    return json(room(p.slice(('/api/play/rooms/' + CODE).length), u.searchParams, b));
  } catch (e: any) { return json({ error: e.message }, e.status ?? 500); }
};
