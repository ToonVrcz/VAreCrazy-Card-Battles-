import type { CardService } from './service.ts';
import { Economy } from './economy.ts';

/** Minimal funnel analytics. Never throws to the caller and never blocks a battle: every failure is swallowed (events are dropped). */
const NAMES = new Set(['game_opened', 'profile_created', 'first_battle_started', 'battle_started', 'battle_completed', 'battle_abandoned', 'tutorial_step_completed', 'feature_opened', 'next_action_selected', 'result_shown', 'next_action_shown', 'client_error', 'connection_issue', 'adventure_guide_picked', 'adventure_stage_started', 'adventure_stage_result', 'adventure_boss_defeated']);
/** Allowlisted props: key -> allowed values (null = short code string [a-z0-9_.-]{1,24} or small integer). */
const PROPS: Record<string, string[] | null> = {
  mode: ['bot', 'online', 'story', 'tournament', 'tutorial', 'test'],
  outcome: ['win', 'loss', 'draw', 'quit'],
  level: ['easy', 'normal', 'hard'],
  first: ['1', '0'], orient: ['portrait', 'landscape'], device: ['phone', 'tablet', 'desktop'],
  turns: null, lp: null, foe: null, ph: ['main', 'battle'], mine: ['1', '0'], step: null, stage: null, guide: null, feature: null, action: null, code: null, route: null, v: null,
};
export const ERROR_ALERT = 10;
const CODE = /^[a-z0-9_.-]{1,24}$/i;
/** Only client_error carries free text (audit LOG-01): links and long hex strings (possible keys) are removed, then cut to 120 characters. */
const errorText = (v: unknown) => String(v ?? '').replace(/https?:\/\/\S+/gi, '[url]').replace(/[0-9a-f]{24,}/gi, '[hex]').replace(/\s+/g, ' ').trim().slice(0, 120);

export function cleanEvent(b: any): { name: string; session: string; props: Record<string, string | number> } | null {
  if (!b || typeof b !== 'object') return null;
  const name = String(b.name ?? ''), session = String(b.session ?? '');
  if (!NAMES.has(name) || !/^[a-z0-9]{8,32}$/i.test(session)) return null;
  const props: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(b.props && typeof b.props === 'object' ? b.props : {})) {
    if (name === 'client_error' && k === 'msg') { const t = errorText(v); if (t) props.msg = t; continue; }
    if (name === 'client_error' && k === 'at') { if (/^[a-z0-9_.:-]{1,32}$/i.test(String(v))) props.at = String(v); continue; }
    if (!(k in PROPS)) continue;
    const s = String(v);
    const allowed = PROPS[k];
    if (allowed ? allowed.includes(s) : (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 100000) || CODE.test(s)) props[k] = typeof v === 'number' ? v : s;
  }
  return { name, session, props };
}

export class Analytics {
  constructor(private svc: CardService) {}
  /** One Discord message when player errors reach ERROR_ALERT within 10 minutes (same webhook as bug reports). */
  private async alertOnSpike(db: any, props: Record<string, string | number>) {
    const n = (await db.query(`SELECT count(*)::int n FROM player_events WHERE name='client_error' AND at > now() - interval '10 minutes'`)).rows[0].n;
    const hook = (globalThis as any).__feedbackHook as undefined | ((r: { category: string; message: string; page: string; player: string }) => Promise<void>);
    if (n !== ERROR_ALERT || !hook) return;
    await Promise.race([hook({ category: 'แจ้งเตือนระบบ', message: `ผู้เล่นเจอ error ${n} ครั้งใน 10 นาที ล่าสุด: ${props.msg ?? '-'} ${props.at ?? ''}`, page: 'play', player: 'ระบบ' }), new Promise(r => setTimeout(r, 3000))]);
  }
  /** Returns true when stored. Missing table (migration 085 not applied), unknown profile key, rate limit or any DB error just returns false. */
  async track(key: string | undefined, body: any): Promise<boolean> {
    try {
      const e = cleanEvent(body); if (!e) return false;
      const db: any = (this.svc as any).db;
      let pid: string | null = null;
      if (key) { try { pid = await new Economy(this.svc).resolve(key); } catch { pid = null; } }
      const per = (await db.query(`SELECT count(*)::int n FROM player_events WHERE session=$1 AND at > now() - interval '1 hour'`, [e.session])).rows[0].n;
      if (per >= 300) return false;
      const all = (await db.query(`SELECT count(*)::int n FROM player_events WHERE at > now() - interval '1 minute'`)).rows[0].n;
      if (all >= 3000) return false;
      await db.query(`INSERT INTO player_events(player_id, session, name, props) VALUES ($1,$2,$3,$4::jsonb)`, [pid, e.session, e.name, JSON.stringify(e.props)]);
      if (e.name === 'client_error') await this.alertOnSpike(db, e.props);
      if (Math.random() < 0.01) await db.query(`DELETE FROM player_events WHERE at < now() - interval '90 days'`);
      return true;
    } catch { return false; }
  }
}
