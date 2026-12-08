import { randomBytes, timingSafeEqual } from 'node:crypto';
import { CardService, AppError, can } from './service.ts';
import { Economy } from './economy.ts';

/** Beta test link: an on/off switch + a secret token. Only super_admin ('users') can read the token or change anything. */
export class Beta {
  constructor(private svc: CardService) {}
  private get db() { return this.svc.db; }
  private async row() { return (await this.db.query<any>(`SELECT enabled, token FROM beta_access WHERE id=1`)).rows[0] as { enabled: boolean; token: string } | undefined; }

  /** Public: is this token valid AND the beta currently switched on? Never says which of the two failed. */
  async check(token: string) {
    const r = await this.row(), a = Buffer.from(String(token ?? '')), b = Buffer.from(r?.token ?? '');
    const ok = !!r && r.enabled && a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
    return { ok };
  }
  /** A player opens the beta link: with a valid token + the switch ON their profile is flagged as a beta tester (all cards unlocked). */
  async join(key: string | undefined, token: unknown) {
    if (!(await this.check(String(token ?? ''))).ok) throw new AppError(403, 'ลิงก์เบต้าไม่ถูกต้องหรือปิดอยู่');
    const pid = await new Economy(this.svc).resolveRequired(key);
    await this.db.query(`UPDATE players SET beta=true WHERE id=$1`, [pid]);
    return { ok: true };
  }
  async status(u: any) { this.need(u); const r = await this.row(); return { enabled: !!r?.enabled, token: r?.token ?? null }; }
  async set(u: any, b: { enabled?: unknown; regenerate?: unknown }) {
    this.need(u);
    const sets: string[] = [], vals: unknown[] = [];
    if (b.enabled !== undefined) { if (typeof b.enabled !== 'boolean') throw new AppError(422, 'enabled ต้องเป็น true/false'); vals.push(b.enabled); sets.push(`enabled=$${vals.length}`); }
    if (b.regenerate === true) { vals.push(randomBytes(16).toString('hex')); sets.push(`token=$${vals.length}`); }
    if (!sets.length) throw new AppError(422, 'ไม่มีอะไรให้เปลี่ยน');
    await this.db.query(`UPDATE beta_access SET ${sets.join(', ')}, updated_at=now() WHERE id=1`, vals);
    await this.svc.audit(u, 'beta.update', '1', { enabled: b.enabled, regenerate: b.regenerate === true }, 'beta');   // the token itself is never written to the audit log
    return this.status(u);
  }
  private need(u: any) { if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users'); }
}
