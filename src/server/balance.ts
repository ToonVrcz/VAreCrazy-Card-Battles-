import { CardService, AppError, can } from './service.ts';
import { Rooms } from './rooms.ts';
import { createGame, act, type CardDef, type Game } from '../engine/game.ts';
import { botPick } from '../engine/bot.ts';
import { loadPlayConfig } from './play-config.ts';

const LIM = { hp: [10, 400], atk: [0, 200], def: [0, 60] } as const;

/** Admin "Balance" page: Lv.15 stats + bot-vs-bot results, quick stat edits, small simulation batches (kept short for the edge CPU limit). */
export class Balance {
  constructor(private svc: CardService) {}
  private get db() { return this.svc.db; }
  private need(u: any) { if (!can(u, 'write')) throw new AppError(403, 'ไม่มีสิทธิ์: write'); }

  /** kind: l15 | l40 | l70 | l99 (characters), spell | trap (Signature + generic draw cards), special (Evolution / Fusion cards). */
  async list(u: any, kind = 'l15') {
    this.need(u);
    const lv = /^l(15|40|70|99)$/.exec(kind);
    if (lv) {
      const r = await this.db.query<any>(`SELECT c.id, c.character_id AS code, c.name, c.hp, c.atk, c.def, c.level, c.status, c.chain_id,
          e.name AS element, b.games, b.wins, b.sig_games, b.sig_wins, b.turns_sum, b.tested_at
        FROM cards c LEFT JOIN taxonomy_values e ON e.id=c.element_id LEFT JOIN card_balance b ON b.card_code=c.character_id
        WHERE c.card_type='character' AND c.level=$1 AND c.status<>'archived' ORDER BY c.character_id`, [+lv[1]]);
      return { kind, cards: r.rows };
    }
    const t = kind === 'special' ? ['evolution', 'fusion'] : kind === 'trap' ? ['trap'] : kind === 'spell' ? ['spell'] : null;
    if (!t) throw new AppError(422, 'kind ไม่ถูกต้อง');
    const r = await this.db.query<any>(`SELECT id, character_id AS code, name, card_type, status, rules_text, support, in_draw, shop_price_points
      FROM cards WHERE card_type = ANY($1::text[]) AND status<>'archived' ORDER BY character_id`, [t]);
    const fx = (await this.db.query<any>(`SELECT card_id, action_text FROM card_effects WHERE card_id = ANY($1::uuid[]) ORDER BY sort_order`, [r.rows.map((x: any) => x.id)])).rows;
    return { kind, cards: r.rows.map((c: any) => ({ ...c, fx: fx.filter((f: any) => f.card_id === c.id).map((f: any) => f.action_text) })) };
  }

  async setStats(u: any, code: string, b: { hp?: unknown; atk?: unknown; def?: unknown }) {
    this.need(u);
    const cur = (await this.db.query<any>(`SELECT id, hp, atk, def, status FROM cards WHERE character_id=$1 AND card_type='character' AND status<>'archived'`, [code])).rows[0];
    if (!cur) throw new AppError(404, 'ไม่พบการ์ด');
    if (cur.status === 'published' && !can(u, 'publish')) throw new AppError(403, 'การ์ดที่เผยแพร่แล้ว ต้องมีสิทธิ์ publish ถึงจะแก้ค่าพลังได้');
    const nv: Record<string, number> = {};
    for (const k of ['hp', 'atk', 'def'] as const) {
      const v = b[k] === undefined ? cur[k] : Number(b[k]);
      if (!Number.isInteger(v) || v < LIM[k][0] || v > LIM[k][1]) throw new AppError(422, `${k.toUpperCase()} ต้องเป็นจำนวนเต็ม ${LIM[k][0]}–${LIM[k][1]}`);
      nv[k] = v;
    }
    if (nv.hp === cur.hp && nv.atk === cur.atk && nv.def === cur.def) return { ok: true, unchanged: true };
    await this.db.query(`UPDATE cards SET hp=$2, atk=$3, def=$4, updated_at=now() WHERE id=$1`, [cur.id, nv.hp, nv.atk, nv.def]);
    await this.db.query(`UPDATE card_balance SET games=0, wins=0, sig_games=0, sig_wins=0, turns_sum=0, tested_at=NULL WHERE card_code=$1`, [code]);   // old results no longer describe this card
    await this.svc.audit(u, 'balance.stats', cur.id, { code, from: { hp: cur.hp, atk: cur.atk, def: cur.def }, to: nv });
    return { ok: true, ...nv };
  }

  /** Plays `games` (≤6) bot-vs-bot games with this character at the heart of the deck vs random opponents, and adds the result to card_balance. */
  async simulate(u: any, code: string, games: number) {
    this.need(u);
    const n = Math.max(1, Math.min(6, Math.floor(games || 4)));
    const rooms: any = new Rooms(this.svc);
    const { pool, pairs, story } = await rooms.loadPool();
    const cfg = await loadPlayConfig(this.db as any);
    const l15 = pool.filter((c: CardDef) => c.type === 'character' && c.level === 15 && c.chain);
    const me = l15.find((c: CardDef) => c.id === code);
    if (!me) throw new AppError(404, 'ไม่พบการ์ด');
    const by = new Map<string, CardDef>(pool.map((c: CardDef) => [c.id, c]));
    const evo = by.get('EVO-001'), fus = by.get('FUS-001');
    const sigOf = (c: CardDef) => pool.filter((s: CardDef) => s.support?.link && s.support.link === c.chain);
    const forms = (chain: string) => pool.filter((c: CardDef) => c.type === 'character' && (c.level ?? 0) > 15 && c.chain === chain);
    const rnd = () => Math.random();
    const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const build = (c: CardDef, withSig: boolean, others: CardDef[]) => {
      const main: CardDef[] = [c, c, c];
      if (withSig) for (const s of sigOf(c)) main.push(s, s);
      for (let i = 0; i < 3 && evo; i++) main.push(evo); if (fus) main.push(fus, fus);
      for (const o of others) { for (let i = 0; i < 3 && main.length < 40; i++) main.push(o); if (main.length >= 40) break; }
      const chains = [...new Set(main.filter(x => x.chain).map(x => x.chain!))];
      return { main: main.slice(0, 40).map(x => ({ ...x })), extra: chains.flatMap(k => forms(k)).slice(0, 15).map(x => ({ ...x })) };
    };
    let w = 0, sw = 0, sg = 0, turns = 0;
    for (let k = 0; k < n; k++) {
      const withSig = k % 2 === 0, first = (rnd() < 0.5 ? 0 : 1) as 0 | 1;
      const rest = shuffle(l15.filter((x: CardDef) => x.chain !== me.chain)), oc = rest[0] as CardDef;
      const A = build(me, withSig, shuffle(rest).slice(0, 10)), B = build(oc, rnd() < 0.5, shuffle(rest).slice(0, 10));
      let g = createGame([A.main, B.main], Math.floor(rnd() * 1e9), first, { storyLinks: story, fusionPairs: pairs, interactive: true, extras: [A.extra, B.extra], cfg } as any) as Game;
      for (let s = 0; g.winner === null && s < 4000; s++) { try { g = act(g, botPick(g)) as Game; } catch { try { g = act(g, { t: g.pending ? 'pass' : 'next' } as any) as Game; } catch { break; } } }
      const win = g.winner === 0 ? 1 : 0; w += win; turns += (g as any).turn ?? 0; if (withSig) { sg++; sw += win; }
    }
    await this.db.query(`INSERT INTO card_balance(card_code,games,wins,sig_games,sig_wins,turns_sum,tested_at) VALUES ($1,$2,$3,$4,$5,$6,now())
      ON CONFLICT (card_code) DO UPDATE SET games=card_balance.games+$2, wins=card_balance.wins+$3, sig_games=card_balance.sig_games+$4, sig_wins=card_balance.sig_wins+$5, turns_sum=card_balance.turns_sum+$6, tested_at=now()`, [code, n, w, sg, sw, turns]);
    return { games: n, wins: w };
  }
}
