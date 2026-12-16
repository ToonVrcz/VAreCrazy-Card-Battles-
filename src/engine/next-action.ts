// Picks the ONE recommended next action shown on the game-over screen. Pure: it only reads facts the server/client already know
// (claimable missions, login bonus, Story availability, tutorial progress, deck, replay). It never grants anything and never changes a reward.
export type NextActionId = 'mission' | 'login' | 'story' | 'tutorial' | 'deck' | 'replay' | 'lobby';
export interface NextCtx {
  claimable: number;              // today's missions that are done and not yet claimed (server /progress)
  loginReady: boolean;            // the 7-day login bonus can be claimed today (server /login-bonus)
  loginPoints: number | null;     // what that claim pays (server value, display only)
  storyOpen: boolean;             // Story switch ON, profile connected, items left to find and today's Story Point cap not reached
  tutorialChapter: number | null; // 0-based next tutorial chapter, null when the basics are done
  usingStarter: boolean;          // still on the pre-built starter deck
  games: number;                  // practice games started in this browser
  canReplay: boolean;             // a practice game can be replayed from this screen
}
export interface NextAction { id: NextActionId; label: string; why: string }

export function pickNextAction(c: NextCtx): NextAction {
  if (c.claimable > 0) return { id: 'mission', label: `รับรางวัลภารกิจ (${c.claimable})`, why: 'ภารกิจวันนี้สำเร็จแล้ว รอรับ Point' };
  if (c.loginReady) return { id: 'login', label: `รับโบนัสล็อกอินวันนี้${c.loginPoints ? ` (+${c.loginPoints} Point)` : ''}`, why: 'วันนี้ยังไม่ได้รับ' };
  if (c.storyOpen) return { id: 'story', label: '📖 เล่น Story Mode ต่อ', why: 'ชนะดวลใน Story ได้ Point จริง และปลดล็อกเนื้อเรื่อง' };
  if (c.tutorialChapter !== null) return { id: 'tutorial', label: `📖 เรียนต่อ: บทที่ ${c.tutorialChapter + 1}`, why: 'ยังเรียนพื้นฐานไม่ครบ' };
  if (c.usingStarter && c.games >= 3) return { id: 'deck', label: '🃏 ปรับเด็คของคุณ', why: 'ตอนนี้ยังใช้เด็คมือใหม่สำเร็จรูป' };
  if (c.canReplay) return { id: 'replay', label: '⚔ เล่นอีกครั้ง', why: 'ลองเล่นอีกเกมได้ทันที' };
  return { id: 'lobby', label: 'กลับหน้าหลัก', why: '' };
}
