import { describe, expect, it } from 'vitest';
import { nearestWithin } from './snap';

const points = [
  { id: 'a', x: 100, y: 100 },
  { id: 'b', x: 130, y: 100 },
  { id: 'c', x: 500, y: 500 },
];

describe('吸着', () => {
  it('範囲内でいちばん近い地点を返す', () => {
    expect(nearestWithin({ x: 120, y: 102 }, points, 30)?.id).toBe('b');
  });

  it('範囲の外なら null', () => {
    expect(nearestWithin({ x: 300, y: 300 }, points, 30)).toBeNull();
  });

  it('ちょうど範囲の境目は吸着する', () => {
    expect(nearestWithin({ x: 500, y: 530 }, points, 30)?.id).toBe('c');
  });

  it('地点がなければ null', () => {
    expect(nearestWithin({ x: 0, y: 0 }, [], 30)).toBeNull();
  });
});
