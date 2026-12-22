import { describe, it, expect } from 'vitest';
import { planBoardPrefetch } from '../src/engine/asset-plan';

describe('board art prefetch plan', () => {
  const counts = { fire: 12, water: 7, dark: 7, holy: 0, neutral: 9, physical: 4 };
  it('picks the 2 most common board elements; ties by name; unknown elements (neutral/physical) are ignored', () => {
    expect(planBoardPrefetch(counts, { land: true })).toEqual(['/assets/board/fire-land.jpg', '/assets/board/dark-land.jpg']);
  });
  it('uses the portrait file in portrait', () => {
    expect(planBoardPrefetch({ wind: 3 }, { land: false })).toEqual(['/assets/board/wind-port.jpg']);
  });
  it('does nothing on data saver or a connection that is not 4g', () => {
    expect(planBoardPrefetch(counts, { land: true, saveData: true })).toEqual([]);
    expect(planBoardPrefetch(counts, { land: true, effectiveType: '3g' })).toEqual([]);
    expect(planBoardPrefetch(counts, { land: true, effectiveType: '4g' }).length).toBe(2);
  });
  it('empty deck, max 0 and hostile element names give no urls', () => {
    expect(planBoardPrefetch({}, { land: true })).toEqual([]);
    expect(planBoardPrefetch(counts, { land: true, max: 0 })).toEqual([]);
    expect(planBoardPrefetch({ '../x': 9 }, { land: true })).toEqual([]);
  });
});
