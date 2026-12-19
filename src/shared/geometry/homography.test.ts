import { describe, expect, it } from 'vitest';
import {
  GeometryError,
  applyHomography,
  checkQuad,
  correctedSize,
  homography,
  orderCorners,
  rectQuad,
  warpPixels,
} from './homography';
import type { Quad } from './point';

// 斜めから撮ったような四隅
const tilted: Quad = [
  { x: 120, y: 80 },
  { x: 900, y: 140 },
  { x: 960, y: 700 },
  { x: 60, y: 660 },
];

describe('射影変換', () => {
  it('四隅が補正後の四隅に一致する', () => {
    const dst = rectQuad(1000, 707);
    const h = homography(tilted, dst);
    tilted.forEach((p, i) => {
      const q = applyHomography(h, p);
      expect(q.x).toBeCloseTo(dst[i].x, 6);
      expect(q.y).toBeCloseTo(dst[i].y, 6);
    });
  });

  it('逆向きの変換で元に戻る', () => {
    const dst = rectQuad(800, 600);
    const forward = homography(tilted, dst);
    const back = homography(dst, tilted);
    const p = { x: 500, y: 400 };
    const q = applyHomography(back, applyHomography(forward, p));
    expect(q.x).toBeCloseTo(p.x, 6);
    expect(q.y).toBeCloseTo(p.y, 6);
  });

  it('四隅がつぶれた形ならエラーになる', () => {
    const line: Quad = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 200, y: 0 },
      { x: 300, y: 0 },
    ];
    expect(() => checkQuad(line)).toThrow(GeometryError);
    expect(() => homography(line, rectQuad(10, 10))).toThrow(GeometryError);
  });

  it('ねじれた四角形（順番違い）はエラーになる', () => {
    const twisted: Quad = [tilted[0], tilted[2], tilted[1], tilted[3]];
    expect(() => checkQuad(twisted)).toThrow(GeometryError);
  });

  it('小さすぎる四角形はエラーになる', () => {
    expect(() => checkQuad(rectQuad(5, 5))).toThrow(GeometryError);
  });

  it('凸の四角形は通る', () => {
    expect(() => checkQuad(tilted)).not.toThrow();
  });
});

describe('orderCorners', () => {
  it('どの順でタップしても、左上・右上・右下・左下に並ぶ', () => {
    const shuffled: Quad = [tilted[2], tilted[0], tilted[3], tilted[1]];
    expect(orderCorners(shuffled)).toEqual(tilted);
  });
});

describe('correctedSize', () => {
  it('A判の縦は 1:√2', () => {
    const size = correctedSize(tilted, { kind: 'a-portrait' });
    expect(size.height / size.width).toBeCloseTo(Math.SQRT2, 2);
  });

  it('A判の横は √2:1', () => {
    const size = correctedSize(tilted, { kind: 'a-landscape' });
    expect(size.width / size.height).toBeCloseTo(Math.SQRT2, 2);
  });

  it('入力した比率を使い、長辺は上限を超えない', () => {
    const big: Quad = rectQuad(8000, 4000);
    const size = correctedSize(big, { kind: 'custom', width: 2, height: 1 }, 3000);
    expect(size).toEqual({ width: 3000, height: 1500 });
  });

  it('比率が0以下ならエラー', () => {
    expect(() => correctedSize(tilted, { kind: 'custom', width: 0, height: 1 })).toThrow(GeometryError);
  });
});

describe('warpPixels', () => {
  it('四隅がそのままの長方形なら、画像は変わらない', () => {
    const width = 4;
    const height = 3;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) data.set([i * 10, 255 - i * 10, 7, 255], i * 4);
    const out = warpPixels({ data, width, height }, rectQuad(width, height), width, height);
    expect(Array.from(out)).toEqual(Array.from(data));
  });

  it('左右を入れ替えた四隅なら、左右が反転する', () => {
    const data = new Uint8ClampedArray([10, 10, 10, 255, 200, 200, 200, 255]);
    const flipped: Quad = [
      { x: 2, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 2, y: 1 },
    ];
    // 反時計回りの四角形でも、凸なら checkQuad を通る
    const out = warpPixels({ data, width: 2, height: 1 }, flipped, 2, 1);
    expect(out[0]).toBe(200);
    expect(out[4]).toBe(10);
  });
});
