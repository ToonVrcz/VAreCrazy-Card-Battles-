import { describe, it, expect } from 'vitest';
import { formatEvent, LEVEL } from '../src/engine/events';

describe('UX audit: ability / hand_full / trap_negated / board_cleared events', () => {
  const base = { id: 1, turn: 1 } as const;
  it('ability names who used it and what it says', () => {
    const f = formatEvent({ ...base, t: 'ability', p: 0, card: 'ซาโตชิ', why: 'ATK +5' });
    expect(f.text).toBe('ตัวละคร ซาโตชิ ของคุณใช้ความสามารถ: ATK +5'); expect(f.level).toBe('important');
    expect(formatEvent({ ...base, t: 'ability', p: 1, card: 'X' }).text).toBe('ตัวละคร X ของฝ่ายตรงข้ามใช้ความสามารถ');
  });
  it('hand_full, trap_negated, board_cleared have readable text and a level', () => {
    expect(formatEvent({ ...base, t: 'hand_full', p: 0, card: 'พลังระเบิด' }).text).toContain('มือเต็ม');
    expect(formatEvent({ ...base, t: 'trap_negated', p: 1, card: 'T' }).text).toContain('ถูกยกเลิก');
    expect(formatEvent({ ...base, t: 'board_cleared', p: 0 }).text).toContain('กระดานถูกทำลาย');
    for (const t of ['ability', 'hand_full', 'trap_negated', 'board_cleared'] as const) expect(LEVEL[t]).toBeTruthy();
  });
});
