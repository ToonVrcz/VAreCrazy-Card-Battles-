import { CardService, AppError, can } from './service.ts';

const HEX = /^#[0-9a-fA-F]{3,8}$/, ID = /^[a-z][a-z0-9-]{0,24}$/;
const EMPTY = { version: 1, elements: {}, environments: {} };

/** Graphic-engine colour overrides (same shape and rules as public/gfx/gfx-config.json; the client validates again). Presentation only. */
export class GfxConfig {
  constructor(private svc: CardService) {}
  private get db() { return this.svc.db; }

  async get() {
    const r = (await this.db.query<any>(`SELECT config FROM gfx_config WHERE id=1`)).rows[0];
    return r?.config ?? EMPTY;
  }

  /** Validate and normalise; throws a Thai message on the first problem. Only known fields are kept. */
  static clean(b: any) {
    if (!b || typeof b !== 'object') throw new AppError(422, 'ข้อมูลไม่ถูกต้อง');
    const out: any = { version: 1, elements: {}, environments: {} };
    for (const [id, e] of Object.entries<any>(b.elements ?? {})) {
      if (!ID.test(id)) throw new AppError(422, 'ชื่อธาตุไม่ถูกต้อง: ' + id);
      for (const k of ['c', 'hi', 'lo']) if (!HEX.test(String(e?.[k]))) throw new AppError(422, `ธาตุ ${id}: สี ${k} ต้องเป็นรหัสสี #hex`);
      const el: any = { c: e.c, hi: e.hi, lo: e.lo };
      if (typeof e.glyph === 'string' && e.glyph) { if (!/^[0-9a-zA-Z .,\-]{1,400}$/.test(e.glyph)) throw new AppError(422, `ธาตุ ${id}: glyph ไม่ถูกต้อง`); el.glyph = e.glyph; }
      out.elements[id] = el;
    }
    for (const [id, e] of Object.entries<any>(b.environments ?? {})) {
      if (!ID.test(id)) throw new AppError(422, 'ชื่อฉากไม่ถูกต้อง: ' + id);
      for (const k of ['e1', 'e2', 'e3']) if (!HEX.test(String(e?.[k]))) throw new AppError(422, `ฉาก ${id}: สี ${k} ต้องเป็นรหัสสี #hex`);
      const parts = Number(e.parts ?? 0);
      if (!Number.isFinite(parts) || parts < 0 || parts > 40) throw new AppError(422, `ฉาก ${id}: จำนวนอนุภาคต้อง 0-40`);
      out.environments[id] = { e1: e.e1, e2: e.e2, e3: e.e3, fog: e.fog !== false, flash: !!e.flash, parts: Math.floor(parts) };
    }
    if (Object.keys(out.elements).length > 40 || Object.keys(out.environments).length > 40) throw new AppError(422, 'ใส่ได้ไม่เกิน 40 รายการ');
    return out;
  }

  async put(u: any, b: any) {
    if (!can(u, 'users')) throw new AppError(403, 'ไม่มีสิทธิ์: users');
    const c = GfxConfig.clean(b);
    await this.db.query(`UPDATE gfx_config SET config=$1::jsonb, updated_at=now(), updated_by=$2 WHERE id=1`, [JSON.stringify(c), String(u.email ?? u.id ?? '')]);
    await this.svc.audit(u, 'gfx_config.update', 'gfx', { elements: Object.keys(c.elements), environments: Object.keys(c.environments) }, 'gfx_config');
    return { ok: true, config: c };
  }
}
