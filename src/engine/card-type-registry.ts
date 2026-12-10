// Card Type Registry: the ONE list of card types the CMS knows, what each one uses, and whether the game engine really runs it.
// Pure data (no I/O) so the Admin page, the server and the tests share it. CMS support is not engine support: a type with
// engine 'none' can be edited and stored but the game ignores it.
export type EngineSupport = 'supported' | 'none';
/** How a part of the card editor relates to the live game: live = the game reads it; admin = CMS only; design = art/flavour; review = needs a human check. */
export type CompatLabel = 'live' | 'admin' | 'design' | 'review';
export type EditorSection = 'art' | 'basic' | 'stats' | 'text' | 'effects' | 'support' | 'relations' | 'shop';

export interface CardTypeDef {
  key: string; label: string; engine: EngineSupport; note?: string;
  hasStats: boolean; hasEffects: boolean; hasSupport: boolean; hasRelations: boolean;
  sections: Record<EditorSection, CompatLabel | null>;   // null = the editor section is not used by this type
}

const S = (o: Partial<Record<EditorSection, CompatLabel | null>>): CardTypeDef['sections'] =>
  ({ art: 'design', basic: 'live', stats: null, text: 'live', effects: null, support: null, relations: null, shop: 'live', ...o });

export const CARD_TYPES: CardTypeDef[] = [
  { key: 'character', label: 'ตัวละคร (Lv.15)', engine: 'supported', hasStats: true, hasEffects: true, hasSupport: false, hasRelations: true, sections: S({ stats: 'live', effects: 'live', relations: 'live' }) },
  { key: 'evolution', label: 'วิวัฒนาการ (Lv.40/70/99)', engine: 'supported', hasStats: true, hasEffects: true, hasSupport: false, hasRelations: true, sections: S({ stats: 'live', effects: 'live', relations: 'live' }), note: 'อยู่ในเด็ควิวัฒนาการ ไม่ใช่เด็คหลัก' },
  { key: 'spell', label: 'เวทมนตร์', engine: 'supported', hasStats: false, hasEffects: false, hasSupport: true, hasRelations: false, sections: S({ support: 'live' }), note: 'เอนจินอ่านผลจาก support (Signature / ทั่วไป) ไม่ใช่จากช่องเอฟเฟกต์' },
  { key: 'trap', label: 'กับดัก', engine: 'supported', hasStats: false, hasEffects: false, hasSupport: true, hasRelations: false, sections: S({ support: 'live' }), note: 'เอนจินอ่านผลจาก support (trigger + ops)' },
  { key: 'fusion', label: 'ฟิวชั่น', engine: 'supported', hasStats: false, hasEffects: false, hasSupport: false, hasRelations: false, sections: S({ basic: 'review', text: 'review' }), note: 'FUS-001 ถูกเอนจินอ่านตาม ID — การ์ดฟิวชั่นใหม่ยังไม่มีผลเพิ่มในเกม' },
  { key: 'item', label: 'ไอเท็ม', engine: 'none', hasStats: false, hasEffects: false, hasSupport: false, hasRelations: false, sections: S({ basic: 'admin', text: 'admin', shop: 'admin' }), note: 'เอนจินยังไม่รองรับไอเท็ม — บันทึกได้แต่ไม่มีผลในเกม' },
];

export const typeDef = (k: string): CardTypeDef | undefined => CARD_TYPES.find(t => t.key === k);

export const COMPAT_LABEL: Record<CompatLabel, string> = { live: 'ใช้ในเกมจริง', admin: 'เฉพาะ Admin', design: 'ข้อมูลออกแบบ', review: 'ต้องตรวจสอบ' };
export const SECTION_LABEL: Record<EditorSection, string> = { art: 'รูปการ์ด', basic: 'ข้อมูลพื้นฐาน', stats: 'HP / ATK / DEF', text: 'ข้อความ', effects: 'เอฟเฟกต์ตัวละคร', support: 'ผลเวท/กับดัก (support)', relations: 'Story / Fusion / Synergy', shop: 'ราคาร้านค้า' };

/** Rows for the editor's compatibility panel: [section label, compat label key] for every section this type uses, plus the engine verdict. */
export function compatReport(cardType: string): { known: boolean; engine: EngineSupport; note?: string; rows: { section: EditorSection; label: string; compat: CompatLabel; text: string }[] } {
  const d = typeDef(cardType);
  if (!d) return { known: false, engine: 'none', note: 'ประเภทนี้ไม่อยู่ในทะเบียน', rows: [] };
  const rows = (Object.keys(d.sections) as EditorSection[]).filter(s => d.sections[s]).map(s => ({ section: s, label: SECTION_LABEL[s], compat: d.sections[s] as CompatLabel, text: COMPAT_LABEL[d.sections[s] as CompatLabel] }));
  return { known: true, engine: d.engine, note: d.note, rows };
}
