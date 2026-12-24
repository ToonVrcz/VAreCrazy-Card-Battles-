// PREVIEW BRANCH ONLY, never merge. Plays the LALAPING story entirely in the browser (progress in localStorage, bot in the page),
// so the owner can try it before the server knows the story. Everything else still goes to the normal API.
import { createGame, act, type Game, type CardDef } from '../engine/game.ts';
import { viewFor, validateDeck } from '../engine/deck-view.ts';
import { forfeit, needsTick, tickRoom, turnLen } from '../engine/turn-timer.ts';
import { advanceBot } from '../server/campaign-bot.ts';
import { POINTS_BY_LEVEL } from '../server/campaign-rules.ts';
import lalaping from '../../db/story/lalaping.json' with { type: 'json' };
declare const BY: Record<string, CardDef>; declare const PAIRS: any; declare const BOTCFG: any; declare const VCZE: any;
const S: any = lalaping, SID = S.id, KEY = 'vcz_prev_lalaping', LV = ['easy', 'normal', 'hard'];
type Save = { ever: string[]; run: Record<string, string[]>; log: { duel_id: string; won: boolean; turns: number; finished_at: string }[] };
const load = (): Save => { try { const j = JSON.parse(localStorage.getItem(KEY) || ''); if (j && j.ever) return j; } catch { /* first visit */ } return { ever: [], run: {}, log: [] }; };
const put = (s: Save) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
const items = (ids: string[]) => S.duels.filter((d: any) => d.item && ids.includes(d.id)).map((d: any) => d.item);
const pub = { ...S, duels: S.duels.map(({ deck: _d, evo: _e, playerDeck: _p, ...r }: any) => ({ ...r, fixedDeck: !!_p })) };
const daily = { used: 0, cap: 200, perWin: 35, byLevel: POINTS_BY_LEVEL };
const lvOf = (x: any) => LV.includes(x) ? x : 'hard';
class Err extends Error { constructor(public status: number, m: string) { super(m); } }
const cards = (ids: string[]) => ids.map(i => { const c = BY[i]; if (!c) throw new Err(400, 'ไม่พบการ์ด ' + i + ' ในตัวอย่างนี้'); return { ...c }; });
const mix = <T,>(a: T[]) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let R: any = null;
const RK = KEY + '_room', keep = () => { try { sessionStorage.setItem(RK, JSON.stringify(R)); } catch { /* full */ } };
function startDuel(b: any) {
  const d = S.duels.find((x: any) => x.id === b.duel); if (!d) throw new Err(404, 'ไม่พบการดวลนี้');
  const tier = lvOf(b.level), level = d.playerDeck ? d.level : tier, now = Date.now(), main = d.playerDeck ?? b.deck, bad = validateDeck(main, new Map(Object.entries(BY))); if (bad) throw new Err(400, bad);
  let g: Game = createGame([mix(cards(main)), mix(cards(d.deck))] as any, Math.floor(Math.random() * 1e9), (Math.random() < .5 ? 0 : 1) as any,
    { storyLinks: VCZE.story, fusionPairs: PAIRS, interactive: true, manualSkill: true, cfg: BOTCFG || undefined, extras: [d.playerDeck ? [] : cards(b.evo ?? []), cards(d.evo ?? [])] } as any);
  const bot = g.players[1], more = (n: number) => { for (let i = 0; i < n; i++) { const c = bot.deck.shift(); if (c) bot.hand.push(c); } };
  if (level === 'hard') { more(1); if (!d.playerDeck) { more(d.bonusDraw ?? 0); bot.lp += d.bonusLp ?? 0; } }
  const meta: any = { deadline: now + 90000, misses: [0, 0], seen: [now, now], campaign: { story: SID, duel: d.id, pays: d.pays, item: d.item ?? null, level, tier, ...(d.playerDeck ? { scripted: true } : {}) } };
  meta.deadline = now + turnLen(meta); g = advanceBot(g, meta, now);
  R = { code: 'LPTEST', token: 'preview', version: 1, g, meta }; settle(); keep(); return { code: R.code, token: R.token, seat: 0 };
}
function settle() {
  const { g, meta } = R; if (g.winner === null || meta.campaignResult) return;
  const c = meta.campaign, s = load(), won = g.winner === 0, first = won && !s.ever.includes(c.duel);
  s.log.unshift({ duel_id: c.duel, won, turns: g.turn, finished_at: new Date().toISOString() }); s.log = s.log.slice(0, 30);
  if (won || c.scripted) { if (!s.ever.includes(c.duel)) s.ever.push(c.duel); const r = s.run[c.tier] ??= []; if (!r.includes(c.duel)) r.push(c.duel); }
  put(s); meta.campaignResult = { won, paid: 0, firstClear: first, item: first ? c.item : null, ...(!won && c.scripted ? { advance: true } : {}) };
}
function view(since = -1) {
  const now = Date.now(), { meta } = R;
  if (R.g.winner === null) { meta.seen = [now, now]; if (needsTick(R.g, meta, 0, now)) { const t = tickRoom(R.g, meta, 0, now); R.g = advanceBot(t.game, meta, now); if (t.changed) R.version++; settle(); keep(); } }
  const done = R.g.winner !== null, c = meta.campaign;
  const base: any = { status: done ? 'finished' : 'playing', seat: 0, version: R.version, serverNow: now, deadline: meta.deadline ?? null, campaign: { story: SID, duel: c.duel, item: c.item, ...(done ? { result: meta.campaignResult } : {}) } };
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
  if (!p.startsWith('/api/play/')) return real(input, init);
  try {
    const b = init.body ? JSON.parse(init.body) : {}, post = init.method === 'POST', s = load(), lv = lvOf(u.searchParams.get('level'));
    if (p === '/api/play/story') { const r = await real(input, init), j = await r.json(); if (!r.ok) return json(j, r.status);
      if (!j.stories.some((x: any) => x.id === SID)) j.stories.push({ id: SID, title: S.title, subtitle: S.subtitle, cover: S.cover, items: { have: items(s.ever).length, total: S.items.length } }); return json(j); }
    if (p === '/api/play/story/' + SID) return json({ script: pub, level: lv, cleared: s.run[lv] ?? [], ever: s.ever, items: items(s.ever), daily });
    if (p === `/api/play/story/${SID}/levels`) return json({ levels: Object.fromEntries(LV.map(l => [l, { cleared: (s.run[l] ?? []).length, total: S.duels.length, ready: false, draws: 0 }])) });
    if (p === `/api/play/story/${SID}/records`) { const per: any = {}; for (const x of s.log) { const y = per[x.duel_id] ??= { duel_id: x.duel_id, wins: 0, losses: 0, last: x.finished_at }; x.won ? y.wins++ : y.losses++; } return json({ perDuel: Object.values(per), recent: s.log }); }
    if (p === `/api/play/story/${SID}/rare-draw`) return post ? json({ error: 'ตัวอย่างนี้ยังไม่แจกการ์ดจริง' }, 409) : json({ eligible: false, level: lv, claimed: false, card: null });
    if (p === `/api/play/story/${SID}/duel` && post) return json(startDuel(b), 201);
    if (p.startsWith('/api/play/rooms/LPTEST')) return json(room(p.slice('/api/play/rooms/LPTEST'.length), u.searchParams, b));
  } catch (e: any) { return json({ error: e.message }, e.status ?? 500); }
  return real(input, init);
};
