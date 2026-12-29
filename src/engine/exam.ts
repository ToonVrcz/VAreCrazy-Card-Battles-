/** War entrance exam (owner 2026-12-29): every card type is taught (the tutorial chapters), then played against an easy bot
 *  with a lent deck of that type. A lesson is passed by using the card AND winning; the last one only asks for a win. Pure. */
import type { CardDef, FusionPair, Game, StoryLink } from './game';
import { DEFAULT_CONFIG, type GameConfig } from './config';

export type ExamUse = 'character' | 'spell' | 'trap' | 'board' | 'signature' | 'evolution' | 'fusion' | 'team' | '';
export interface Note { title: string; text: string }
export interface ExamData { synergy?: GameConfig['synergy']; story?: StoryLink[] }
export interface Lesson { use: ExamUse; title: string; chapters: number[]; goal: string; notes: Note[] }
/** `chapters` are tutorial chapter indexes (play page `CH`), taught before the game. */
export const LESSONS: Lesson[] = [
  { use: 'character', title: 'ตัวละครและความสามารถ', chapters: [0, 1, 2, 3], goal: 'อัญเชิญตัวละครแล้วชนะ', notes: [
    { title: 'ความสามารถตัวละคร', text: 'ตัวละครหลายตัวมีความสามารถของตัวเอง แบบที่ทำงานตอนอัญเชิญหรือวิวัฒนาการจะรอให้กดปุ่ม "ใช้สกิล" (มี ✨ ที่ตัวละคร) แบบอื่นทำงานเองเมื่อถึงจังหวะ' }] },
  { use: 'spell', title: 'เวทมนตร์', chapters: [6], goal: 'ร่ายเวทอย่างน้อย 1 ครั้ง แล้วชนะ', notes: [] },
  { use: 'trap', title: 'กับดัก', chapters: [7], goal: 'วางกับดักอย่างน้อย 1 ครั้ง แล้วชนะ', notes: [
    { title: 'กับดักสวนกลับ', text: 'กับดักบางใบทำงานเมื่อฝ่ายตรงข้ามเปิดกับดัก และยกเลิกผลของกับดักใบนั้นได้' }] },
  { use: 'board', title: 'การ์ดกระดานและธาตุ', chapters: [10, 11], goal: 'ใช้การ์ดกระดานอย่างน้อย 1 ครั้ง แล้วชนะ', notes: [
    { title: 'สถานะพิษ', text: 'ตัวละครที่ติดพิษจะเสีย HP ต่อเนื่องอีกหลายเทิร์น ดูได้จากสัญลักษณ์บนตัวละคร' }] },
  { use: 'signature', title: 'Signature', chapters: [9], goal: 'ใช้การ์ด Signature กับเจ้าของอย่างน้อย 1 ครั้ง แล้วชนะ', notes: [
    { title: 'ข้อจำกัด', text: 'ใช้ Signature ได้ 1 ใบต่อเทิร์น และเทิร์นที่ใช้ Signature จะวิวัฒนาการหรือ Fusion ไม่ได้' },
    { title: 'การ์ดติดตัว', text: 'Signature บางใบเป็นการ์ด "ติดตัว": วางค้างที่แถวหลังและเสริมพลังตัวละครเจ้าของจนกว่าตัวละครนั้นจะออกจากสนาม' }] },
  { use: 'evolution', title: 'วิวัฒนาการ', chapters: [4, 8], goal: 'วิวัฒนาการอย่างน้อย 1 ครั้ง แล้วชนะ', notes: [] },
  { use: 'fusion', title: 'Fusion', chapters: [5], goal: 'Fusion อย่างน้อย 1 ครั้ง แล้วชนะ', notes: [
    { title: 'Fusion ธีม', text: 'การ์ด Fusion ธีมใช้ได้กับคู่ตัวละครของมันเท่านั้น ได้โบนัสมากกว่า และกลายเป็นการ์ดร่างรวมใบใหม่' }] },
  { use: 'team', title: 'Synergy และ Story', chapters: [], goal: 'ให้โบนัส Synergy และ Story ติดอย่างละครั้ง แล้วชนะ', notes: [
    { title: 'Synergy (ทีม)', text: 'ตัวละครต่างใบในทีมเดียวกันตั้งแต่ 2 ตัวบนสนามฝั่งเรา จะได้โบนัสสถานะ ยิ่งครบหลายตัวยิ่งแรง และแต่ละทีมมีสกิลทีมของตัวเอง แตะ i ที่การ์ดเพื่อดูว่าอยู่ทีมไหน' },
    { title: 'Story (คู่เรื่องราว)', text: 'ตัวละครบางคู่มีเรื่องราวต่อกัน ลงสนามพร้อมกันจะได้โบนัส หรือบางคู่เป็นข้อเสีย ดูได้ในรายละเอียดการ์ด' }] },
  { use: '', title: 'สอบจริง', chapters: [], goal: 'ใช้ได้ทุกการ์ด ชนะให้ได้', notes: [
    { title: 'กฎที่ต้องระวัง', text: 'มือถือได้ 10 ใบ จั่วตอนมือเต็มการ์ดจะลงสุสาน · จั่วใบสุดท้ายของเด็ค (เด็คหมด) จะแพ้ · โจมตีผู้เล่นตรงๆ แรงสุดครั้งละ 60 · วิวัฒนาการกับ Fusion รวมกันได้เทิร์นละ 1 ครั้ง' }] },
];

type Def = CardDef & { support?: { link?: string; who?: string; ops: { op: string; who?: string }[] }; text?: string; fx?: { t: string }[] };
type Mine = Game & { examNames?: string[]; examSeen?: { syn?: boolean; story?: boolean } };
const lesson = (n: number) => LESSONS[n - 1] ?? LESSONS[0];

const EVO_WORDS = /evolution|fusion|วิวัฒนาการ|ฟิวชัน|อีโว/i;
const needsEvo = (c: Def) => EVO_WORDS.test([c.text ?? '', ...(c.fx ?? []).map(e => e.t)].join(' '));
const isBoard = (c: Def) => !!c.support?.ops.some(o => o.op === 'board_element');
const is: Record<Exclude<ExamUse, '' | 'team'>, (c: Def) => boolean> = {
  character: c => c.type === 'character', spell: c => c.type === 'spell' && !c.support, trap: c => c.type === 'trap' && !c.support,
  board: isBoard, signature: c => !!c.support?.link, evolution: c => c.type === 'evolution', fusion: c => c.type === 'fusion',
};

/** Config of an exam game, built on the live rules `base`. */
export function examCfg(n: number, base: GameConfig = DEFAULT_CONFIG): GameConfig {
  const c = structuredClone(base);
  if (n < 4) c.elements = {};
  if (n < 8) c.synergy = { cap: { hp: 0, def: 0, atk: 0 }, groups: {}, members: {} };
  if (n < 7) c.fusionAny = null;
  return c;
}
export const examFoeLp = (n: number): number | null => (n < LESSONS.length ? 60 : null);

export function examDeck(defs: Def[], n: number, rnd: () => number = Math.random, pairs: FusionPair[] = [], data: ExamData = {}, size = 40): CardDef[] {
  const mix = <T>(a: T[]) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const d: Def[] = [], copies = new Map<string, number>();
  const put = (c: Def | undefined, k = 1) => { for (let i = 0; i < k && c && d.length < size && (copies.get(c.id) ?? 0) < 3; i++) { d.push({ ...c }); copies.set(c.id, (copies.get(c.id) ?? 0) + 1); } };
  const take = (list: Def[], k: number) => { const to = Math.min(size, d.length + k); for (let i = 0; d.length < to && i < list.length * 3; i++) put(list[i % list.length]); };
  const plain = (use: 'spell' | 'trap') => mix(defs.filter(c => is[use](c) && !needsEvo(c)));
  const chars = mix(defs.filter(c => c.type === 'character' && c.level === 15));
  const forms = new Set(defs.filter(c => c.type === 'character' && c.level === 40).map(c => c.chain));
  // Only listed pairs can fuse: lend whole pairs, and remember them for the opening hand.
  const of = (chain: string) => chars.find(c => c.chain === chain);
  const couples = mix(pairs.filter(p => of(p.a) && of(p.b))).slice(0, 4);
  const owner = (c: Def) => chars.find(x => x.chain === c.support!.link);
  const signatures = mix(defs.filter(c => c.type === 'spell' && c.support?.link && !isBoard(c) && c.support.ops.some(o => o.who === 'ally') && !needsEvo(c) && owner(c)));
  const signature = (k: number, each: number) => signatures.slice(0, k).forEach(s => { put(s, each); put(owner(s), each); });
  const use = lesson(n).use;
  let first: Def[] = chars;
  if (use === 'spell') take(plain('spell'), 12);
  if (use === 'trap') take(plain('trap'), 10);
  if (use === 'board') { take(mix(defs.filter(isBoard)), 9); take(plain('spell'), 4); }
  if (use === 'signature') signature(4, 3);
  if (use === 'evolution') { put(defs.find(c => c.id === 'EVO-001'), 3); first = chars.filter(c => forms.has(c.chain)); }
  if (use === 'fusion') { put(defs.find(c => c.id === 'FUS-001'), 3); couples.forEach(p => { put(of(p.a), 3); put(of(p.b), 3); }); }
  if (use === 'team') {
    // one whole team, plus the two characters of a story pair that helps them
    const inTeam = (t: string) => chars.filter(c => data.synergy?.members[c.id]?.includes(t));
    const team = mix(Object.keys(data.synergy?.groups ?? {})).find(t => inTeam(t).length >= 2);
    const [a, b] = storyPair(data.story ?? [], of, rnd);
    put(a, 3); put(b, 3);
    if (team) inTeam(team).slice(0, 4).forEach(c => put(c, 3));
  }
  if (use === '') {
    take(plain('spell'), 4); take(plain('trap'), 4); take(mix(defs.filter(isBoard)), 3); signature(2, 2);
    put(defs.find(c => c.id === 'EVO-001'), 3); put(defs.find(c => c.id === 'FUS-001'), 2);
    couples.slice(0, 2).forEach(p => { put(of(p.a), 2); put(of(p.b), 2); });
    first = chars.filter(c => forms.has(c.chain));
  }
  take(first, size - d.length);
  take(chars, size - d.length);
  return d;
}

/** Arranges seat 0's opening hand so the lesson can be done, and remembers which names count as "used". */
export function examHand(g: Game, n: number, pairs: FusionPair[] = [], data: ExamData = {}): void {
  const p = g.players[0], use = lesson(n).use, all = () => [...p.hand, ...p.deck] as Def[];
  (g as Mine).examNames = use && use !== 'team' ? [...new Set(all().filter(is[use]).map(c => c.name))] : [];
  const kept = new Set<number>();
  const need = (ok: (c: Def) => boolean) => {
    let i = (p.hand as Def[]).findIndex((c, k) => !kept.has(k) && ok(c));
    if (i < 0) {
      const from = (p.deck as Def[]).findIndex(ok), to = p.hand.findIndex((_, k) => !kept.has(k));
      if (from < 0 || to < 0) return undefined;
      [p.hand[to], p.deck[from]] = [p.deck[from], p.hand[to]]; i = to;
    }
    kept.add(i); return p.hand[i] as Def;
  };
  const character = (c: Def) => c.type === 'character' && c.level === 15;
  if (use === 'team') {
    const has = (chain: string) => all().find(c => character(c) && c.chain === chain);
    const link = (data.story ?? []).find(l => good(l) && has(l.a) && has(l.b));
    const teamsOf = (c: Def) => data.synergy?.members[c.id] ?? [];
    const team = Object.keys(data.synergy?.groups ?? {}).find(t => new Set(all().filter(c => teamsOf(c).includes(t)).map(c => c.id)).size >= 2);
    if (team) { const first = need(c => teamsOf(c).includes(team)); need(c => teamsOf(c).includes(team) && c.id !== first?.id); }
    if (link) { need(c => character(c) && c.chain === link.a); need(c => character(c) && c.chain === link.b); }
    return;
  }
  if (use === 'signature') { const s = need(is.signature); need(c => character(c) && c.chain === s?.support?.link); return; }
  if (use && use !== 'character') need(is[use]);
  if (use === 'fusion') {
    const has = (chain: string) => all().some(c => character(c) && c.chain === chain), pr = pairs.find(x => has(x.a) && has(x.b));
    if (pr) { need(c => character(c) && c.chain === pr.a); need(c => character(c) && c.chain === pr.b); return; }
  }
  need(character); need(character);
}

/** A story pair that only helps, with both characters available. */
const good = (l: StoryLink) => l.mods.every(m => m.amount > 0);
function storyPair(links: StoryLink[], of: (chain: string) => Def | undefined, rnd: () => number): (Def | undefined)[] {
  const ok = links.filter(l => good(l) && of(l.a) && of(l.b)), l = ok[Math.floor(rnd() * ok.length)];
  return l ? [of(l.a), of(l.b)] : [];
}

/** True once seat 0 has used the lesson's card type (call after every action: the event list is short). */
export function examUsed(g: Game, n: number): boolean {
  const use = lesson(n).use;
  if (!use) return true;
  if (use === 'team') {   // both bonuses seen on seat 0's side at least once (not necessarily at the same time)
    const seen = ((g as Mine).examSeen ??= {}), mine = g.players[0].field.filter(Boolean);
    if (mine.some(u => u!.synGroups?.length)) seen.syn = true;
    if (mine.some(u => u!.storyNames?.length)) seen.story = true;
    return !!(seen.syn && seen.story);
  }
  const names = (g as Mine).examNames ?? [];
  return (g.events ?? []).some(e => e.p === 0 && (
    use === 'character' ? e.t === 'summon'
      : use === 'evolution' ? e.t === 'evolve'
      : use === 'fusion' ? e.t === 'fuse'
      : (e.t === 'cast' || e.t === 'set_trap') && !!e.card && names.includes(e.card)));
}
