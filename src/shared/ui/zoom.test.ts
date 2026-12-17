import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, initialZoom, viewOf, zoomAt } from './zoom';

describe('図面の拡大', () => {
  it('倍率1なら画像全体を表示する', () => {
    expect(viewOf(initialZoom(1000, 700), 1000, 700)).toEqual({ x: 0, y: 0, w: 1000, h: 700 });
  });

  it('拡大しても画像の外は表示しない', () => {
    const z = zoomAt(initialZoom(1000, 700), 2, 1000, 700, 0, 0);
    const v = viewOf(z, 1000, 700);
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
    expect(v.w).toBe(500);
  });

  it('指定した点を同じ場所に保つ', () => {
    const z0 = initialZoom(1000, 1000);
    const z1 = zoomAt(z0, 2, 1000, 1000, 600, 600);
    const v = viewOf(z1, 1000, 1000);
    // 600 は、拡大前も拡大後も表示範囲の 60% の位置にある
    expect((600 - v.x) / v.w).toBeCloseTo(0.6, 6);
  });

  it('倍率は1から上限まで', () => {
    expect(zoomAt(initialZoom(10, 10), 0.2, 10, 10).s).toBe(1);
    expect(zoomAt(initialZoom(10, 10), 100, 10, 10).s).toBe(MAX_ZOOM);
  });
});
