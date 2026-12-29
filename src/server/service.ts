import { KEEP_PUBLISHED } from './live-cards.ts';
import type { Caller } from './caller.ts';
import type { PGlite } from '@electric-sql/pglite';
import { scryptSync, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateSystem, toLegacy, type SystemConfig } from '../engine/effect-registry.ts';
import { checkLimit, type LimitField } from '../engine/effect-text.ts';
import { parseEffect } from '../engine/effects.ts';
import { validateSupport } from '../engine/support-registry.ts';
import { SITE_SLOTS, cleanLink } from './site-images.ts';

export type Role = 'super_admin' | 'card_editor' | 'reviewer' | 'publisher' | 'viewer';
export class AppError extends Error {
  constructor(public code: number, msg: string) { super(msg); }
}
export interface User { id: string; email: string; role: Role }

// ---- permissions ----
const PERMS: Record<Role, string[]> = {
  super_admin: ['read', 'write', 'submit', 'review', 'publish', 'users', 'import'],
  card_editor: ['read', 'write', 'submit', 'import'],
  reviewer: ['read', 'review'],
  publisher: ['read', 'publish'],
  viewer: ['read'],
};
export const can = (u: User, p: string) => PERMS[u.role]?.includes(p);
function need(u: User, p: string) { if (!can(u, p)) throw new AppError(403, `ไม่มีสิทธิ์: ${p}`); }

// from -> to -> required permission
const FLOW: Record<string, Record<string, string>> = {
  draft: { in_review: 'submit' },
  in_review: { approved: 'review', draft: 'review' },
  approved: { published: 'publish', draft: 'review' },
  published: { archived: 'publish', draft: 'publish' },
  archived: { draft: 'publish' },
};

export const TRIGGERS = ['on_summon','on_evolve','on_attack','on_destroyed','turn_start','turn_end','to_graveyard','passive','combo','on_cast'];
const DURATIONS = ['instant','until_end_of_turn','n_turns','permanent'];
const LIMITS = ['none','once_per_turn','once_per_game'];

// ---- auth ----
export const LOGIN_MAX_FAILS = 5, LOGIN_WINDOW_MIN = 10;
const hashPw = (pw: string, salt = randomBytes(16).toString('hex')) =>
  `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;
const checkPw = (pw: string, stored: string) => {
  const [salt, h] = stored.split(':');
  return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(pw, salt, 32));
};
const DUMMY_HASH = hashPw('no-such-account');
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/** Game pages an announcement may open (keys of EVGO in play.html). */
export const EVENT_LINKS = ['shop', 'draw', 'deck', 'col', 'rank', 'story', 'mis', 'pvp', 'profile'];
export class CardService {
  /** Optional remote storage hook (Supabase Storage); falls back to local disk. */
  public put?: (path: string, data: Uint8Array, mime: string) => Promise<void>;
  /** Optional remote delete (Supabase Storage). */
  public remove?: (path: string) => Promise<void>;
  constructor(public db: PGlite, public storageDir = './storage') {}

  /** Saves a `media/<name>` file to remote storage, or to disk in local/dev runs. */
  async storeFile(path: string, data: Uint8Array, mime: string) {
    if (this.put) return this.put(path, data, mime);
    mkdirSync(this.storageDir, { recursive: true }); writeFileSync(join(this.storageDir, path.replace(/^media\//, '')), data);
  }
  /** Best effort: a file that cannot be deleted must not fail the request that replaced it. */
  async dropFile(path: string) {
    try { if (this.remove) await this.remove(path); else rmSync(join(this.storageDir, path.replace(/^media\//, '')), { force: true }); }
    catch (e) { console.error('file not deleted', path, e); }
  }

  async createUser(email: string, password: string, role: Role) {
    if (password.length < 8) throw new AppError(400, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');
    await this.db.query(`INSERT INTO admin_users(email,role_key,password_hash) VALUES ($1,$2,$3)`,
      [email.toLowerCase(), role, hashPw(password)]);
  }

  /** Runs a throttle query. If migration 018 is not applied yet (table missing, 42P01) login keeps working unthrottled instead of locking every admin out; any other error is raised. */
  private async throttleSql(sql: string, params: any[] = []): Promise<{ rows: any[] }> {
    try { return await this.db.query<any>(sql, params); }
    catch (e: any) { if (e?.code === '42703' && /client|peer/.test(String(e.message))) { console.error('apply migration 106 (login limit per caller inactive)');
      return this.db.query<any>(sql.startsWith('INSERT') ? `INSERT INTO admin_login_failures(email) VALUES ($1)` : `SELECT count(*)::int mine, 0 peer, 0 total FROM admin_login_failures WHERE email=$1 AND at > now() - make_interval(mins => $2)`, sql.startsWith('INSERT') ? [params[0]] : [params[0], params[1]]); }
      if (e?.code === '42P01' && /admin_login_failures/.test(String(e.message))) { console.error('admin_login_failures missing: apply migration 018 (login throttle inactive)'); return { rows: [] as any[] }; } throw e; }
  }
  /** True when this caller must wait. Failures count per (email, caller) so a stranger cannot lock the owner out; a looser limit per unforgeable
   *  network address stops header rotation, and a very loose one per email stops a widely distributed guess. Without caller headers: per email only. */
  private async throttled(em: string, c: Caller) {
    const r = await this.throttleSql(`SELECT count(*) FILTER (WHERE client=$3)::int mine, count(*) FILTER (WHERE peer=$4)::int peer, count(*)::int total
      FROM admin_login_failures WHERE email=$1 AND at > now() - make_interval(mins => $2)`, [em, LOGIN_WINDOW_MIN, c.client, c.peer]);
    const n = r.rows[0]; if (!n) return false;
    if (!c.client) return n.total >= LOGIN_MAX_FAILS;
    return n.mine >= LOGIN_MAX_FAILS || n.peer >= LOGIN_MAX_FAILS * 6 || n.total >= LOGIN_MAX_FAILS * 40;
  }

  /** Throttle: after LOGIN_MAX_FAILS wrong attempts for one email within LOGIN_WINDOW_MIN minutes, every attempt (even a correct one) is refused until the window passes. */
  async login(email: string, password: string, caller: Caller = { client: '', peer: '' }) {
    const em = email.toLowerCase().slice(0, 200);
    if (await this.throttled(em, caller)) throw new AppError(429, `ลองผิดหลายครั้งเกินไป รอ ${LOGIN_WINDOW_MIN} นาทีแล้วลองใหม่`);
    const r = await this.db.query<any>(`SELECT * FROM admin_users WHERE email=$1 AND is_active`, [em]);
    const u = r.rows[0];
    const ok = checkPw(password, u?.password_hash || DUMMY_HASH);   // same work whether the email exists or not (audit SEC-09)
    if (!u || !u.password_hash || !ok) {
      await this.throttleSql(`INSERT INTO admin_login_failures(email, client, peer) VALUES ($1,$2,$3)`, [em, caller.client, caller.peer]);
      await this.throttleSql(`DELETE FROM admin_login_failures WHERE at < now() - interval '1 day'`);
      throw new AppError(401, 'อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    }
    await this.throttleSql(`DELETE FROM admin_login_failures WHERE email=$1`, [em]);
    const token = randomBytes(32).toString('hex');
    await this.db.query(`INSERT INTO admin_sessions(token_hash,user_id,expires_at) VALUES ($1,$2, now() + interval '12 hours')`, [sha(token), u.id]);
    return { token, user: { id: u.id, email: u.email, role: u.role_key } as User };
  }

  async auth(token?: string): Promise<User> {
    if (!token) throw new AppError(401, 'ต้องเข้าสู่ระบบ');
    const r = await this.db.query<any>(
      `SELECT u.id,u.email,u.role_key FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id
       WHERE s.token_hash=$1 AND s.expires_at>now() AND u.is_active`, [sha(token)]);
    if (!r.rows[0]) throw new AppError(401, 'เซสชันหมดอายุ');
    return { id: r.rows[0].id, email: r.rows[0].email, role: r.rows[0].role_key };
  }

  async logout(token: string) { await this.db.query(`DELETE FROM admin_sessions WHERE token_hash=$1`, [sha(token)]); }

  async audit(u: User, action: string, id: string, diff?: unknown, entity = 'card') {
    await this.db.query(`INSERT INTO audit_log(actor,action,entity,entity_id,diff) VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [u.email, action, entity, id, JSON.stringify(diff ?? null)]);
  }

  // ---- user management (super_admin only) ----
  private static ROLES: Role[] = ['super_admin', 'card_editor', 'reviewer', 'publisher', 'viewer'];

  async listUsers(u: User) {
    need(u, 'users');
    return (await this.db.query(`SELECT id,email,role_key AS role,is_active,created_at FROM admin_users ORDER BY created_at, email`)).rows;
  }

  async adminCreateUser(u: User, email: string, password: string, role: Role) {
    need(u, 'users');
    email = String(email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$|^[^@\s]+@local$/.test(email)) throw new AppError(400, 'อีเมลไม่ถูกต้อง');
    if (!CardService.ROLES.includes(role)) throw new AppError(400, 'role ไม่ถูกต้อง');
    try { await this.createUser(email, password, role); }
    catch (e: any) {
      if (e instanceof AppError) throw e;
      if (/unique|duplicate/i.test(e.message)) throw new AppError(409, 'อีเมลนี้มีผู้ใช้แล้ว');
      throw e;
    }
    const id = (await this.db.query<any>(`SELECT id FROM admin_users WHERE email=$1`, [email])).rows[0].id;
    await this.audit(u, 'user:create', email, { role }, 'user');
    return id as string;
  }

  private async activeSupers() {
    return (await this.db.query<any>(`SELECT count(*)::int c FROM admin_users WHERE role_key='super_admin' AND is_active`)).rows[0].c as number;
  }

  async updateUser(u: User, id: string, patch: { role?: Role; is_active?: boolean }) {
    need(u, 'users');
    const t = (await this.db.query<any>(`SELECT * FROM admin_users WHERE id=$1`, [id])).rows[0];
    if (!t) throw new AppError(404, 'ไม่พบผู้ใช้');
    const newRole = patch.role ?? t.role_key, newActive = patch.is_active ?? t.is_active;
    if (!CardService.ROLES.includes(newRole)) throw new AppError(400, 'role ไม่ถูกต้อง');
    if (id === u.id && (!newActive || newRole !== t.role_key)) throw new AppError(409, 'แก้ role หรือปิดบัญชีของตัวเองไม่ได้');
    const losesSuper = t.role_key === 'super_admin' && t.is_active && (newRole !== 'super_admin' || !newActive);
    if (losesSuper && (await this.activeSupers()) <= 1) throw new AppError(409, 'ต้องเหลือ Super Admin ที่ใช้งานอย่างน้อย 1 คน');
    await this.db.query(`UPDATE admin_users SET role_key=$1,is_active=$2 WHERE id=$3`, [newRole, newActive, id]);
    if (!newActive || newRole !== t.role_key) await this.db.query(`DELETE FROM admin_sessions WHERE user_id=$1`, [id]); // force re-login
    await this.audit(u, 'user:update', t.email, { role: newRole, is_active: newActive }, 'user');
  }

  async resetPassword(u: User, id: string, password: string) {
    need(u, 'users');
    if (String(password ?? '').length < 8) throw new AppError(400, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว');
    const t = (await this.db.query<any>(`SELECT email FROM admin_users WHERE id=$1`, [id])).rows[0];
    if (!t) throw new AppError(404, 'ไม่พบผู้ใช้');
    await this.db.query(`UPDATE admin_users SET password_hash=$1 WHERE id=$2`, [hashPw(password), id]);
    await this.db.query(`DELETE FROM admin_sessions WHERE user_id=$1`, [id]);
    await this.audit(u, 'user:reset-password', t.email, null, 'user');
  }

  async changeOwnPassword(u: User, oldPw: string, newPw: string, keepToken?: string) {
    if (String(newPw ?? '').length < 8) throw new AppError(400, 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัว');
    const r = (await this.db.query<any>(`SELECT password_hash FROM admin_users WHERE id=$1`, [u.id])).rows[0];
    if (!r || !checkPw(String(oldPw ?? ''), r.password_hash)) throw new AppError(401, 'รหัสผ่านเดิมไม่ถูกต้อง');
    await this.db.query(`UPDATE admin_users SET password_hash=$1 WHERE id=$2`, [hashPw(newPw), u.id]);
    await this.db.query(`DELETE FROM admin_sessions WHERE user_id=$1 AND token_hash<>$2`, [u.id, keepToken ? sha(keepToken) : '']);
    await this.audit(u, 'user:change-password', u.email, null, 'user');
  }

  // ---- taxonomy helpers ----
  private async taxId(tax: string, key?: string | null) {
    if (!key) return null;
    await this.db.query(`INSERT INTO taxonomies(key,name) VALUES ($1,$1) ON CONFLICT DO NOTHING`, [tax]);
    const r = await this.db.query<any>(
      `INSERT INTO taxonomy_values(taxonomy_key,key,name) VALUES ($1,$2,$2)
       ON CONFLICT (taxonomy_key,key) DO UPDATE SET key=EXCLUDED.key RETURNING id`, [tax, key]);
    return r.rows[0].id as string;
  }
  private async chainId(key?: string | null, name?: string | null) {
    if (!key) return null;
    const r = await this.db.query<any>(
      `INSERT INTO evolution_chains(key,name) VALUES ($1,COALESCE($2,$1)) ON CONFLICT (key) DO UPDATE SET name=COALESCE($2,evolution_chains.name) RETURNING id`, [key, name || null]);
    return r.rows[0].id as string;
  }

  // ---- read ----
  private static SELECT = `
    SELECT c.id, c.character_id, c.name, c.card_type, c.level, c.hp, c.atk, c.def, c.has_combo,
      c.rules_text, c.flavor_text, c.atk_icon, c.shop_price_points, c.shop_price_vrcoin, c.status, c.version_no, c.updated_at, c.support, c.name_en,
      ch.key AS chain_key, ch.name AS chain_name, pf.character_id AS evolves_from,
      el.key AS element, ra.key AS race, cl.key AS class,
      m.storage_path AS image_path, m.render_mode, m.id AS media_id
    FROM cards c
    LEFT JOIN evolution_chains ch ON ch.id=c.chain_id
    LEFT JOIN cards pf ON pf.id=c.evolves_from
    LEFT JOIN taxonomy_values el ON el.id=c.element_id
    LEFT JOIN taxonomy_values ra ON ra.id=c.race_id
    LEFT JOIN taxonomy_values cl ON cl.id=c.class_id
    LEFT JOIN media_assets m ON m.id=c.media_id`;

  async listCards(u: User, f: { status?: string; q?: string } = {}) {
    need(u, 'read');
    const p: unknown[] = []; const w: string[] = [];
    if (f.status) { p.push(f.status); w.push(`c.status=$${p.length}`); }
    if (f.q) { p.push(`%${f.q}%`); w.push(`(c.name ILIKE $${p.length} OR c.character_id ILIKE $${p.length})`); }
    const r = await this.db.query<any>(`${CardService.SELECT} ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY ch.key, c.level, c.character_id`, p);
    return r.rows;
  }
  async getCard(u: User, id: string) {
    need(u, 'read');
    const r = await this.db.query<any>(`${CardService.SELECT} WHERE c.id=$1`, [id]);
    if (!r.rows[0]) throw new AppError(404, 'ไม่พบการ์ด');
    return { ...r.rows[0], effects: (await this.effectsFor([id])).get(id) ?? [] };
  }

  /** Edit the data-driven config of a Signature Spell/Trap. Draft only; validated against the shared registry; audit-logged. */
  async saveSupport(u: User, id: string, input: any) {
    need(u, 'write');
    const cur = (await this.db.query<any>(`SELECT status, card_type, support FROM cards WHERE id=$1`, [id])).rows[0];
    if (!cur) throw new AppError(404, 'ไม่พบการ์ด');
    if (!['spell', 'trap'].includes(cur.card_type)) throw new AppError(409, 'ตั้งค่านี้ใช้ได้เฉพาะเวทมนตร์/กับดัก');
    if (cur.status !== 'draft') throw new AppError(409, 'แก้ไขได้เฉพาะสถานะ Draft (ถอนกลับเป็น Draft ก่อน)');
    const chains = (await this.db.query<any>(`SELECT key FROM evolution_chains`)).rows.map(r => r.key as string);
    const { errors, clean } = validateSupport(input?.support, { cardType: cur.card_type, chains });
    if (errors.length) throw new AppError(422, errors.join('; '));
    await this.db.query(`UPDATE cards SET support=$1::jsonb WHERE id=$2`, [JSON.stringify(clean), id]);
    await this.audit(u, 'support:update', id, { before: cur.support, after: clean });
    return this.getCard(u, id);
  }

  private async effectsFor(ids: string[]) {
    const m = new Map<string, any[]>();
    if (!ids.length) return m;
    const r = await this.db.query<any>(`SELECT card_id,trigger,condition_text,cost_text,target_text,action_text,duration,duration_turns,use_limit,description,config
      FROM card_effects WHERE card_id = ANY($1::uuid[]) ORDER BY card_id, sort_order`, [ids]);
    for (const { card_id, ...e } of r.rows) (m.get(card_id) ?? m.set(card_id, []).get(card_id)!).push(e);
    return m;
  }

  /** Text field with the CMS limits (Unicode code points, normalized). Over the limit = 400. */
  static cleanText(field: LimitField, raw: unknown, label: string): string | null {
    const c = checkLimit(field, raw);
    if (c.over) throw new AppError(400, `${label} ยาวเกิน ${c.max} ตัวอักษร (ตอนนี้ ${c.len})`);
    return c.text || null;
  }

  private static cleanEffects(raw: any, by: string): any[] {
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { throw new AppError(400, 'effects ต้องเป็น JSON'); } }
    if (!Array.isArray(raw)) throw new AppError(400, 'effects ต้องเป็นรายการ');
    if (raw.length > 10) throw new AppError(400, 'เอฟเฟกต์ได้ไม่เกิน 10 รายการต่อการ์ด');
    return raw.map((e, i) => {
      const n = i + 1;
      const t = (v: any) => (v == null || String(v).trim() === '' ? null : String(v).trim());
      const sys: SystemConfig | undefined = e.config?.system;
      let x: any;
      let config: any = null;
      if (sys) {
        // Structured Editor payload: the Registry decides; the legacy text columns are derived here, never trusted from the client.
        const issues = validateSystem(sys);
        if (issues.length) throw new AppError(400, `เอฟเฟกต์ #${n}: ${issues.map(s => s.message).join(' / ')}`);
        const l = toLegacy(sys);
        x = { ...l, description: t(e.description) };
        const c = e.config.content ?? {};
        const now = new Date().toISOString();
        config = { schema: 1, system: sys,
          content: { effect_name: CardService.cleanText('effect_name', c.effect_name, `เอฟเฟกต์ #${n}: ชื่อ Effect`), special_condition_text: CardService.cleanText('special_condition_text', c.special_condition_text, `เอฟเฟกต์ #${n}: ข้อความเงื่อนไขพิเศษ`) },
          ack: (Array.isArray(e.config.ack) ? e.config.ack : []).filter((a: any) => typeof a === 'string').slice(0, 20).map((code: string) => ({ code, by, at: now })) };
      } else {
        x = { trigger: t(e.trigger), condition_text: t(e.condition_text), cost_text: t(e.cost_text), target_text: t(e.target_text),
          action_text: t(e.action_text), duration: t(e.duration) ?? 'instant', duration_turns: e.duration_turns ? Number(e.duration_turns) : null,
          use_limit: t(e.use_limit) ?? 'none', description: t(e.description) };
      }
      x.use_limit = x.use_limit ?? 'none'; x.duration = x.duration ?? 'instant';
      if (!x.trigger || !TRIGGERS.includes(x.trigger)) throw new AppError(400, `เอฟเฟกต์ #${n}: จังหวะ (trigger) ไม่ถูกต้อง`);
      if (!x.description) throw new AppError(400, `เอฟเฟกต์ #${n}: ต้องมีคำอธิบายที่ผู้เล่นเห็น`);
      x.description = CardService.cleanText('description', x.description, `เอฟเฟกต์ #${n}: คำอธิบาย`);
      if (!DURATIONS.includes(x.duration)) throw new AppError(400, `เอฟเฟกต์ #${n}: ระยะเวลาไม่ถูกต้อง`);
      if (!LIMITS.includes(x.use_limit)) throw new AppError(400, `เอฟเฟกต์ #${n}: ขีดจำกัดการใช้ไม่ถูกต้อง`);
      if (x.duration === 'n_turns' && !x.duration_turns) throw new AppError(400, `เอฟเฟกต์ #${n}: ระบุจำนวนเทิร์น`);
      if (x.duration !== 'n_turns') x.duration_turns = null;
      x.config = config;
      return x;
    });
  }

  // ---- write ----
  async saveCard(u: User, input: any, id?: string) {
    need(u, 'write');
    if (!input.character_id || !input.name || !input.card_type) throw new AppError(400, 'ต้องมี character_id, name, card_type');
    if (id) {
      const cur = (await this.db.query<any>(`SELECT status FROM cards WHERE id=$1`, [id])).rows[0];
      if (!cur) throw new AppError(404, 'ไม่พบการ์ด');
      if (cur.status !== 'draft') throw new AppError(409, 'แก้ไขได้เฉพาะสถานะ Draft (ถอนกลับเป็น Draft ก่อน)');
    }
    const effects = input.effects == null || input.effects === '' ? undefined : CardService.cleanEffects(input.effects, u.email);
    const chain = await this.chainId(input.chain_key, input.chain_name);
    const [el, ra, cl] = await Promise.all([
      this.taxId('element', input.element), this.taxId('race', input.race), this.taxId('class', input.class)]);
    let from: string | null = null;
    if (input.evolves_from) {
      const r = await this.db.query<any>(`SELECT id FROM cards WHERE character_id=$1`, [input.evolves_from]);
      if (!r.rows[0]) throw new AppError(400, `ไม่พบร่างก่อนหน้า ${input.evolves_from}`);
      from = r.rows[0].id;
    }
    // Whole numbers only (blank = null). Ranges mirror the DB CHECKs (level 1..99, stats >= 0) plus an upper guard far above any real card.
    const n = (v: any, label: string, min: number, max: number) => {
      if (v === '' || v == null) return null;
      const x = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
      if (!Number.isInteger(x) || x < min || x > max) throw new AppError(400, `${label} ต้องเป็นจำนวนเต็ม ${min}–${max}`);
      return x;
    };
    const STAT = 99999, PRICE = 1_000_000;
    const vals = [input.character_id, input.name, input.card_type, n(input.level, 'Level', 1, 99), chain, from, n(input.hp, 'HP', 0, STAT), n(input.atk, 'ATK', 0, STAT),
      n(input.def, 'DEF', 0, STAT) ?? 0, !!input.has_combo, CardService.cleanText('rules_text', input.rules_text, 'ข้อความกติกา'), CardService.cleanText('flavor_text', input.flavor_text, 'Flavor text'), el, ra, cl, input.media_id || null, n(input.shop_price_points, 'ราคา (Point)', 0, PRICE), n(input.shop_price_vrcoin, 'ราคา (Vrcoin)', 0, PRICE), input.atk_icon || null];
    try {
      let cid = id;
      if (id) {
        await this.db.query(`UPDATE cards SET character_id=$1,name=$2,card_type=$3,level=$4,chain_id=$5,evolves_from=$6,hp=$7,atk=$8,def=$9,
          has_combo=$10,rules_text=$11,flavor_text=$12,element_id=$13,race_id=$14,class_id=$15,media_id=$16,shop_price_points=$17,shop_price_vrcoin=$18,atk_icon=$19 WHERE id=$20`, [...vals, id]);
      } else {
        const r = await this.db.query<any>(`INSERT INTO cards(character_id,name,card_type,level,chain_id,evolves_from,hp,atk,def,has_combo,
          rules_text,flavor_text,element_id,race_id,class_id,media_id,shop_price_points,shop_price_vrcoin,atk_icon,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING id`, [...vals, u.id]);
        cid = r.rows[0].id;
      }
      if ('name_en' in input) {
        const en = typeof input.name_en === 'string' ? input.name_en.trim() : '';
        if (en.length > 120) throw new AppError(400, 'ชื่อภาษาอังกฤษยาวเกิน 120 ตัวอักษร');
        await this.db.query(`UPDATE cards SET name_en=$1 WHERE id=$2`, [en || null, cid]);
      }
      if (effects) {
        await this.db.query(`DELETE FROM card_effects WHERE card_id=$1`, [cid]);
        for (const [i, e] of effects.entries())
          await this.db.query(`INSERT INTO card_effects(card_id,sort_order,trigger,condition_text,cost_text,target_text,action_text,duration,duration_turns,use_limit,description,config)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)`, [cid, i, e.trigger, e.condition_text, e.cost_text, e.target_text, e.action_text, e.duration, e.duration_turns, e.use_limit, e.description, e.config ? JSON.stringify(e.config) : null]);
      }
      await this.audit(u, id ? 'update' : 'create', cid!, input);
      return this.getCard(u, cid!);
    } catch (e: any) {
      if (e instanceof AppError) throw e;
      if (/unique|duplicate/i.test(e.message)) throw new AppError(409, 'Character ID ซ้ำ หรือ Level ซ้ำในสายเดียวกัน');
      throw new AppError(400, e.message);
    }
  }

  /** Removes a Draft card (effects/meta cascade). Non-drafts must be withdrawn to Draft first. */
  async deleteCard(u: any, id: string) {
    need(u, 'write');
    const c = (await this.db.query<any>('SELECT id,status,character_id FROM cards WHERE id=$1', [id])).rows[0];
    if (!c) throw new AppError(404, 'ไม่พบการ์ด');
    if (c.status !== 'draft') throw new AppError(409, 'ลบได้เฉพาะการ์ดสถานะ Draft (ถอนกลับเป็น Draft ก่อน)');
    const ref = (await this.db.query<any>('SELECT character_id FROM cards WHERE evolves_from=$1', [id])).rows;
    if (ref.length) throw new AppError(409, `ลบไม่ได้: ${ref.map(r => r.character_id).join(', ')} วิวัฒนาการมาจากใบนี้ (ลบหรือแก้ใบนั้นก่อน)`);
    const fr = (await this.db.query<any>('SELECT name FROM fusion_recipes WHERE result_card_id=$1', [id])).rows;
    if (fr.length) throw new AppError(409, `ลบไม่ได้: เป็นผลลัพธ์ของสูตร Fusion ${fr.map(r => r.name).join(', ')}`);
    await this.db.query('DELETE FROM cards WHERE id=$1', [id]);
    await this.audit(u, 'delete', id, { character_id: c.character_id });
    return { ok: true };
  }

  async transition(u: User, id: string, to: string) {
    const cur = (await this.db.query<any>(`SELECT status,character_id,card_type FROM cards WHERE id=$1`, [id])).rows[0];
    if (!cur) throw new AppError(404, 'ไม่พบการ์ด');
    const perm = FLOW[cur.status]?.[to];
    if (!perm) throw new AppError(409, `เปลี่ยน ${cur.status} → ${to} ไม่ได้`);
    need(u, perm);
    if (['in_review', 'approved', 'published'].includes(to) && cur.card_type === 'character') {
      // Publish gate: a character may only advance when every ability is one the engine really runs (spells/traps/evolution/fusion run by card ID, so they are exempt).
      const fx = (await this.effectsFor([id])).get(id) ?? [];
      const dead = fx.map((e, i) => ({ e, n: i + 1 })).filter(({ e }) => !parseEffect(e));
      if (dead.length) throw new AppError(422, `ส่งต่อไม่ได้: เอฟเฟกต์ ${dead.map(({ e, n }) => `#${n} "${String(e.description).slice(0, 30)}"`).join(', ')} ยังไม่ทำงานในเอนจิน (แก้ให้เป็นค่าที่ Registry รองรับ หรือลบออก)`);
    }
    try {
      if (cur.status === 'published' && to === 'draft') await this.db.query(KEEP_PUBLISHED, [id]);   // the game keeps playing this version while the card is edited
      await this.db.query(`UPDATE cards SET status=$1 WHERE id=$2`, [to, id]);
    } catch (e: any) {
      throw new AppError(422, e.message.replace(/^.*PUBLISH_RULE: /, ''));
    }
    await this.audit(u, `status:${cur.status}->${to}`, id);
    return this.getCard(u, id);
  }

  /** Image type from the first bytes (JPEG FF D8 FF, PNG 89 'PNG' CRLF 1A LF, WEBP 'RIFF'....'WEBP'); null = not an accepted image. */
  static sniffImage(b: Uint8Array): { mime: string; ext: string } | null {
    const at = (i: number, s: number[]) => b.length >= i + s.length && s.every((v, k) => b[i + k] === v);
    if (at(0, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
    if (at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
    if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) return { mime: 'image/webp', ext: 'webp' };
    return null;
  }
  async uploadMedia(u: User, filename: string, mime: string, data: Buffer, renderMode: 'full' | 'art_only' = 'art_only') {
    need(u, 'write');
    if (!({ 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1 } as Record<string, number>)[mime]) throw new AppError(400, 'รองรับเฉพาะ JPG/PNG/WEBP');
    if (data.length > 5 * 1024 * 1024) throw new AppError(413, 'ไฟล์ใหญ่เกิน 5MB');
    // The Content-Type header is client-supplied: trust the file signature instead. A real image sent with a wrong label is kept under its real type.
    const real = CardService.sniffImage(data);
    if (!real) throw new AppError(400, 'ไฟล์ไม่ใช่รูป JPG/PNG/WEBP ที่ถูกต้อง');
    mime = real.mime;
    const name = `${randomBytes(8).toString('hex')}.${real.ext}`;
    if (this.put) await this.put(`media/${name}`, data, mime);
    else { mkdirSync(this.storageDir, { recursive: true }); writeFileSync(join(this.storageDir, name), data); }
    const r = await this.db.query<any>(`INSERT INTO media_assets(storage_path,mime,render_mode) VALUES ($1,$2,$3) RETURNING id,storage_path`,
      [`media/${name}`, mime, renderMode]);
    return r.rows[0] as { id: string; storage_path: string };
  }

  // ---- player avatars (gallery the players choose from: reused Lv.15 character art + uploaded images) ----
  async listAvatars(u: User) {
    need(u, 'read');
    const rows = (await this.db.query<any>(`SELECT a.id, a.label, a.card_id, a.media_id, a.sort_order, a.active, COALESCE(um.storage_path, cm.storage_path) path,
        (SELECT count(*)::int FROM players p WHERE p.avatar_id=a.id) used, a.owner_player_id, (SELECT name FROM players p WHERE p.id=a.owner_player_id) owner
      FROM avatars a LEFT JOIN media_assets um ON um.id=a.media_id LEFT JOIN cards c ON c.character_id=a.card_id LEFT JOIN media_assets cm ON cm.id=c.media_id
      ORDER BY a.sort_order, a.label`)).rows;
    return { items: rows.map((r: any) => ({ id: r.id, label: r.label, source: r.owner_player_id ? 'player' : r.card_id ? 'card' : 'upload', owner: r.owner ?? null, card_id: r.card_id, sort_order: r.sort_order, active: r.active, used: r.used, path: r.path ? '/' + r.path : null })) };
  }
  async addAvatar(u: User, b: { label?: unknown; media_id?: unknown }) {
    need(u, 'write');
    const label = String(b.label ?? '').trim().slice(0, 40), mid = String(b.media_id ?? '');
    if (!label) throw new AppError(400, 'ต้องตั้งชื่ออวาตาร์');
    if (!/^[0-9a-f-]{36}$/i.test(mid) || !(await this.db.query<any>(`SELECT 1 FROM media_assets WHERE id=$1::uuid`, [mid])).rows[0]) throw new AppError(400, 'ไม่พบไฟล์รูป');
    const r = await this.db.query<any>(`INSERT INTO avatars(label, media_id, sort_order) VALUES ($1,$2::uuid,(SELECT COALESCE(max(sort_order),0)+1 FROM avatars)) RETURNING id`, [label, mid]);
    await this.audit(u, 'avatar:add', r.rows[0].id, { label }, 'avatar');
    return { ok: true, id: r.rows[0].id };
  }
  async updateAvatar(u: User, id: string, b: { label?: unknown; active?: unknown; sort_order?: unknown }) {
    need(u, 'write');
    const cur = (await this.db.query<any>(`SELECT label, active, sort_order FROM avatars WHERE id=$1::uuid`, [id])).rows[0];
    if (!cur) throw new AppError(404, 'ไม่พบอวาตาร์');
    const label = b.label === undefined ? cur.label : String(b.label).trim().slice(0, 40), active = b.active === undefined ? cur.active : !!b.active;
    const so = b.sort_order === undefined ? cur.sort_order : Math.max(0, Math.min(9999, Math.floor(Number(b.sort_order)) || 0));
    if (!label) throw new AppError(400, 'ชื่อห้ามว่าง');
    await this.db.query(`UPDATE avatars SET label=$2, active=$3, sort_order=$4 WHERE id=$1::uuid`, [id, label, active, so]);
    await this.audit(u, 'avatar:update', id, { label, active, sort_order: so }, 'avatar');
    return { ok: true };
  }
  async listSiteImages(u: User) {
    need(u, 'read');
    const rows = (await this.db.query<any>(`SELECT s.slot, s.title, s.subtitle, s.link, s.active, m.storage_path path FROM site_images s JOIN media_assets m ON m.id=s.media_id`)).rows;
    const by = new Map<string, any>(rows.map((r: any) => [r.slot, r]));
    return { items: SITE_SLOTS.map(sl => { const r = by.get(sl.id); return { slot: sl.id, label: sl.label, hint: sl.hint, text: !!sl.text, set: !!r, path: r ? '/' + r.path : null, title: r?.title ?? '', subtitle: r?.subtitle ?? '', link: r?.link ?? '', active: r ? r.active : true }; }) };
  }
  async setSiteImage(u: User, slot: string, b: { media_id?: unknown; title?: unknown; subtitle?: unknown; link?: unknown; active?: unknown }) {
    need(u, 'write');
    if (!SITE_SLOTS.some(x => x.id === slot)) throw new AppError(404, 'ไม่รู้จักตำแหน่งรูปนี้');
    const link = cleanLink(b.link);
    if (link === null) throw new AppError(400, 'ลิงก์ต้องเป็น https://… หรือชื่อหน้าในเกม (lobby, col, deck, shop, rank, hist, profile, more)');
    const title = String(b.title ?? '').trim().slice(0, 80), subtitle = String(b.subtitle ?? '').trim().slice(0, 160), active = b.active === undefined ? true : !!b.active;
    const cur = (await this.db.query<any>(`SELECT media_id FROM site_images WHERE slot=$1`, [slot])).rows[0];
    let mid = b.media_id === undefined || b.media_id === null || b.media_id === '' ? cur?.media_id : String(b.media_id);
    if (!mid) throw new AppError(400, 'ต้องเลือกไฟล์รูป');
    if (!/^[0-9a-f-]{36}$/i.test(String(mid)) || !(await this.db.query<any>(`SELECT 1 FROM media_assets WHERE id=$1::uuid`, [mid])).rows[0]) throw new AppError(400, 'ไม่พบไฟล์รูป');
    await this.db.query(`INSERT INTO site_images(slot, media_id, title, subtitle, link, active, updated_at) VALUES ($1,$2::uuid,$3,$4,$5,$6,now())
      ON CONFLICT (slot) DO UPDATE SET media_id=$2::uuid, title=$3, subtitle=$4, link=$5, active=$6, updated_at=now()`, [slot, mid, title, subtitle, link, active]);
    await this.audit(u, 'site_image:set', slot, { title, link, active }, 'site_image');
    return { ok: true };
  }
  async deleteSiteImage(u: User, slot: string) {
    need(u, 'write');
    await this.db.query(`DELETE FROM site_images WHERE slot=$1`, [slot]);
    await this.audit(u, 'site_image:clear', slot, {}, 'site_image');
    return { ok: true };
  }
  // ---- bug reports (in-game feedback) ----
  async listFeedback(u: User) {
    need(u, 'read');
    return { items: (await this.db.query<any>(`SELECT r.id, r.created_at, r.category, r.message, r.page, r.status, p.name player FROM bug_reports r LEFT JOIN players p ON p.id=r.player_id ORDER BY (r.status='new') DESC, r.created_at DESC LIMIT 200`)).rows };
  }
  async setFeedbackStatus(u: User, id: string, b: { status?: unknown }) {
    need(u, 'write');
    if (b.status !== 'new' && b.status !== 'done') throw new AppError(400, 'สถานะไม่ถูกต้อง');
    const r = await this.db.query<any>(`UPDATE bug_reports SET status=$2 WHERE id=$1::uuid RETURNING id`, [id, b.status]);
    if (!r.rows[0]) throw new AppError(404, 'ไม่พบรายงาน');
    await this.audit(u, 'feedback:status', id, { status: b.status }, 'feedback');
    return { ok: true };
  }
  async deleteFeedback(u: User, id: string) {
    need(u, 'write');
    if (!(await this.db.query<any>(`DELETE FROM bug_reports WHERE id=$1::uuid RETURNING id`, [id])).rows[0]) throw new AppError(404, 'ไม่พบรายงาน');
    await this.audit(u, 'feedback:delete', id, null, 'feedback');
    return { ok: true };
  }
  // ---- play events (announcements) ----
  private cleanEvent(b: any, cur?: any) {
    const title = b.title === undefined ? cur?.title : String(b.title).trim().slice(0, 80), body = b.body === undefined ? (cur?.body ?? '') : String(b.body).trim().slice(0, 1000);
    if (!title) throw new AppError(400, 'ต้องใส่หัวข้อ');
    const dt = (v: unknown, old: any) => { if (v === undefined) return old ?? null; if (v === null || v === '') return null; const d = new Date(String(v)); if (isNaN(d.getTime())) throw new AppError(400, 'วันเวลาไม่ถูกต้อง'); return d.toISOString(); };
    const starts = dt(b.starts_at, cur?.starts_at && new Date(cur.starts_at).toISOString()), ends = dt(b.ends_at, cur?.ends_at && new Date(cur.ends_at).toISOString());
    if (starts && ends && starts >= ends) throw new AppError(400, 'เวลาจบต้องหลังเวลาเริ่ม');
    const sort = b.sort_order === undefined ? (cur?.sort_order ?? 0) : Math.max(0, Math.min(9999, Math.floor(Number(b.sort_order)) || 0));
    const kind = b.kind === undefined ? (cur?.kind ?? 'news') : String(b.kind);
    if (!['news', 'event', 'card'].includes(kind)) throw new AppError(400, 'ประเภทไม่ถูกต้อง');
    const image = b.image_path === undefined ? (cur?.image_path ?? '') : String(b.image_path ?? '').trim();
    if (image && (!/^\/(media|assets)\/[\w./-]+$/.test(image) || image.includes('..'))) throw new AppError(400, 'รูปต้องเป็นรูปที่อัปโหลดในระบบ');
    const link = b.link === undefined ? (cur?.link ?? '') : String(b.link ?? '').trim();
    if (link && !EVENT_LINKS.includes(link) && !/^https:\/\/[^\s<>"']{1,300}$/.test(link)) throw new AppError(400, 'ลิงก์ต้องเป็นหน้าในเกมหรือ https://');
    return { title, body, starts, ends, active: b.active === undefined ? (cur?.active ?? true) : !!b.active, sort, kind, image, link };
  }
  async listEvents(u: User) {
    need(u, 'read');
    return { items: (await this.db.query<any>(`SELECT id, title, body, starts_at, ends_at, active, sort_order, kind, image_path, link FROM play_events ORDER BY sort_order, created_at DESC`)).rows };
  }
  async addEvent(u: User, b: any) {
    need(u, 'write');
    const e = this.cleanEvent(b ?? {});
    const r = await this.db.query<any>(`INSERT INTO play_events(title, body, starts_at, ends_at, active, sort_order, kind, image_path, link) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [e.title, e.body, e.starts, e.ends, e.active, e.sort, e.kind, e.image, e.link]);
    await this.audit(u, 'event:add', r.rows[0].id, { title: e.title }, 'event');
    return { ok: true, id: r.rows[0].id };
  }
  async updateEvent(u: User, id: string, b: any) {
    need(u, 'write');
    const cur = (await this.db.query<any>(`SELECT * FROM play_events WHERE id=$1::uuid`, [id])).rows[0];
    if (!cur) throw new AppError(404, 'ไม่พบกิจกรรม');
    const e = this.cleanEvent(b ?? {}, cur);
    await this.db.query(`UPDATE play_events SET title=$2, body=$3, starts_at=$4, ends_at=$5, active=$6, sort_order=$7, kind=$8, image_path=$9, link=$10, updated_at=now() WHERE id=$1::uuid`, [id, e.title, e.body, e.starts, e.ends, e.active, e.sort, e.kind, e.image, e.link]);
    await this.audit(u, 'event:update', id, { title: e.title, active: e.active }, 'event');
    return { ok: true };
  }
  async deleteEvent(u: User, id: string) {
    need(u, 'write');
    const r = await this.db.query<any>(`DELETE FROM play_events WHERE id=$1::uuid RETURNING title`, [id]);
    if (!r.rows[0]) throw new AppError(404, 'ไม่พบกิจกรรม');
    await this.audit(u, 'event:delete', id, { title: r.rows[0].title }, 'event');
    return { ok: true };
  }
  async deleteAvatar(u: User, id: string) {
    need(u, 'write');
    const file = (await this.db.query<any>(`SELECT m.id, m.storage_path path FROM avatars a JOIN media_assets m ON m.id=a.media_id WHERE a.id=$1::uuid AND a.owner_player_id IS NOT NULL`, [id])).rows[0];
    const r = await this.db.query<any>(`DELETE FROM avatars WHERE id=$1::uuid RETURNING label`, [id]);   // players using it fall back to the default (FK ON DELETE SET NULL)
    if (!r.rows[0]) throw new AppError(404, 'ไม่พบอวาตาร์');
    if (file) { await this.db.query(`DELETE FROM media_assets WHERE id=$1`, [file.id]); await this.dropFile(file.path); }   // moderation: a player's picture is removed for good
    await this.audit(u, 'avatar:delete', id, { label: r.rows[0].label }, 'avatar');
    return { ok: true };
  }
  /** Adds an avatar for every published Lv.15 character that has none yet (new cards appear in the gallery). */
  async syncCardAvatars(u: User) {
    need(u, 'write');
    const r = await this.db.query<any>(`INSERT INTO avatars(label, card_id, sort_order)
      SELECT c.name, c.character_id, (SELECT COALESCE(max(sort_order),0) FROM avatars) + (row_number() OVER (ORDER BY c.character_id))::int
      FROM cards c WHERE c.card_type='character' AND c.level=15 AND c.status='published' AND c.media_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM avatars a WHERE a.card_id=c.character_id) RETURNING id`);
    await this.audit(u, 'avatar:sync-cards', 'cards', { added: r.rows.length }, 'avatar');
    return { ok: true, added: r.rows.length };
  }

  // ---- card frames (per type: "type:spell", per character level: "level:40|70|99", per card: "card:<character_id>") ----
  // Read-only list for the public play screen (frames are not secret).
  async publicFrames() {
    return (await this.db.query<any>(`SELECT f.scope, m.storage_path AS path FROM card_frames f JOIN media_assets m ON m.id=f.media_id ORDER BY f.scope`)).rows;
  }
  async listFrames(u: User) {
    need(u, 'read');
    return (await this.db.query<any>(`SELECT f.scope, m.storage_path AS path FROM card_frames f JOIN media_assets m ON m.id=f.media_id ORDER BY f.scope`)).rows;
  }
  async setFrame(u: User, scope: string, mediaId: string) {
    need(u, 'write');
    if (!/^(type:(character|evolution|fusion|spell|trap|item)|level:(40|70|99)|card:[\w-]+)$/.test(scope)) throw new AppError(400, 'scope ไม่ถูกต้อง');
    if (!(await this.db.query<any>(`SELECT 1 FROM media_assets WHERE id=$1`, [mediaId])).rows[0]) throw new AppError(400, 'ไม่พบไฟล์กรอบ');
    await this.db.query(`INSERT INTO card_frames(scope,media_id) VALUES ($1,$2) ON CONFLICT (scope) DO UPDATE SET media_id=$2, updated_at=now()`, [scope, mediaId]);
    return { ok: true };
  }
  async deleteFrame(u: User, scope: string) {
    need(u, 'write');
    await this.db.query(`DELETE FROM card_frames WHERE scope=$1`, [scope]);
    return { ok: true };
  }

  // ---- export / import ----
  static COLS = ['character_id', 'name', 'card_type', 'level', 'chain_key', 'evolves_from', 'hp', 'atk', 'def', 'has_combo',
    'element', 'race', 'class', 'atk_icon', 'shop_price_points', 'shop_price_vrcoin', 'rules_text', 'flavor_text', 'image_path', 'effects'];

  async exportJSON(u: User) {
    const cards = await this.listCards(u);
    const fx = await this.effectsFor(cards.map((c: any) => c.id));
    return cards.map((c: any) => ({ ...Object.fromEntries(CardService.COLS.map(k => [k, c[k] ?? null])), effects: fx.get(c.id) ?? [] }));
  }
  async exportCSV(u: User) {
    const rows = await this.exportJSON(u);
    const esc = (v: any) => { const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return [CardService.COLS.join(','), ...rows.map(r => CardService.COLS.map(k => esc((r as any)[k])).join(','))].join('\n');
  }

  static parseCSV(text: string): any[] {
    const rows: string[][] = []; let row: string[] = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = []; }
      else f += ch;
    }
    row.push(f); if (row.some(x => x !== '')) rows.push(row);
    const [head, ...body] = rows;
    return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] === '' ? null : r[i]])));
  }

  /** Upserts cards as Draft in ONE transaction; any bad row rolls everything back. dryRun rolls back always. */
  async importCards(u: User, items: any[], dryRun = false) {
    need(u, 'import');
    const errors: { row: number; message: string }[] = [];
    let created = 0, updated = 0;
    class Rollback extends Error {}
    try {
      await this.db.transaction(async tx => {
        const svc = new CardService(tx as unknown as PGlite, this.storageDir); svc.put = this.put;
        const byCode = new Map<string, any>();
        for (const [i, it] of items.entries()) {
          if (byCode.has(it.character_id)) errors.push({ row: i + 2, message: `character_id ซ้ำในไฟล์: ${it.character_id}` });
          byCode.set(it.character_id, it);
        }
        if (errors.length) throw new Rollback();
        // pass 1: without evolves_from; pass 2: link
        const ids = new Map<string, string>();
        for (const [i, it] of items.entries()) {
          try {
            const ex = (await tx.query<any>(`SELECT id,status FROM cards WHERE character_id=$1`, [it.character_id])).rows[0];
            if (ex && ex.status !== 'draft') throw new AppError(409, `${it.character_id} ไม่ใช่ Draft จึงนำเข้าทับไม่ได้`);
            let media_id: string | null = null;
            if (it.image_path) {
              media_id = (await tx.query<any>(`INSERT INTO media_assets(storage_path,mime) VALUES ($1,'image/jpeg')
                ON CONFLICT (storage_path) DO UPDATE SET storage_path=EXCLUDED.storage_path RETURNING id`, [it.image_path])).rows[0].id;
            }
            const saved = await svc.saveCard(u, { ...it, evolves_from: null, media_id, has_combo: it.has_combo === true || it.has_combo === 'true' }, ex?.id);
            ids.set(it.character_id, saved.id);
            ex ? updated++ : created++;
          } catch (e: any) { errors.push({ row: i + 2, message: e.message }); }
        }
        if (errors.length) throw new Rollback();
        for (const [i, it] of items.entries()) {
          if (!it.evolves_from) continue;
          const to = ids.get(it.character_id)!;
          const from = (await tx.query<any>(`SELECT id FROM cards WHERE character_id=$1`, [it.evolves_from])).rows[0];
          if (!from) { errors.push({ row: i + 2, message: `ไม่พบร่างก่อนหน้า ${it.evolves_from}` }); continue; }
          await tx.query(`UPDATE cards SET evolves_from=$1 WHERE id=$2`, [from.id, to]);
        }
        if (errors.length || dryRun) throw new Rollback();
      });
    } catch (e) { if (!(e instanceof Rollback)) throw e; }
    const ok = errors.length === 0;
    if (ok && !dryRun) await this.audit(u, 'import', 'bulk', { created, updated });
    return { ok, dryRun, created: ok ? created : 0, updated: ok ? updated : 0, errors };
  }

  async auditLog(u: User, limit = 50) {
    need(u, 'read');
    return (await this.db.query(`SELECT id,actor,action,entity,entity_id,at FROM audit_log ORDER BY id DESC LIMIT $1`, [limit])).rows;
  }
}
