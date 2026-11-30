/** Fixed image slots the Admin can fill. Everything else in the UI keeps its built-in art. */
export const SITE_SLOTS: { id: string; label: string; hint: string; text?: boolean }[] = [
  { id: 'lobby_hero', label: 'ภาพ Headline หน้าล็อบบี้ (แนวตั้ง)', hint: 'แนวตั้ง/จัตุรัส ~941×600 ตัวละคร+โลโก้' },
  { id: 'page_top', label: 'พื้นหลังหัวหน้าย่อย (แนวตั้ง)', hint: 'แนวนอน ~760×420 ภาพบรรยากาศ ไม่มีตัวหนังสือ' },
  { id: 'npc', label: 'ตัวละครข้างกล่องคำพูด (หัวหน้าย่อย)', hint: 'PNG/WEBP พื้นโปร่งใส สูง ~500px' },
  { id: 'event_1', label: 'Event / ประกาศ #1', hint: 'ภาพแบนเนอร์ ~900×400', text: true },
  { id: 'event_2', label: 'Event / ประกาศ #2', hint: 'ภาพแบนเนอร์ ~900×400', text: true },
  { id: 'event_3', label: 'Event / ประกาศ #3', hint: 'ภาพแบนเนอร์ ~900×400', text: true },
  { id: 'event_4', label: 'Event / ประกาศ #4', hint: 'ภาพแบนเนอร์ ~900×400', text: true },
  { id: 'shop_banner', label: 'แบนเนอร์หน้าร้านค้า', hint: 'ภาพแบนเนอร์ ~900×300', text: true },
];
export const INTERNAL_LINKS = ['lobby', 'col', 'deck', 'shop', 'rank', 'hist', 'profile', 'more'];
/** '' (no link), an in-game page keyword, or an absolute http(s) URL. Anything else (javascript:, data:, ...) is refused. */
export function cleanLink(v: unknown): string | null {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (INTERNAL_LINKS.includes(s)) return s;
  if (s.length <= 500 && /^https?:\/\/[^\s<>"']+$/i.test(s)) return s;
  return null;
}
