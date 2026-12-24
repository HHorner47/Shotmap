import { describe, expect, it } from 'vitest';
import { applyHomography, homography, rectQuad } from './homography';
import type { Quad } from './point';
import { recorrectPoint, type CorrectionFrame } from './recorrect';

const oldFrame: CorrectionFrame = {
  corners: [
    { x: 120, y: 80 },
    { x: 900, y: 140 },
    { x: 960, y: 700 },
    { x: 60, y: 660 },
  ],
  width: 1000,
  height: 707,
};

const newCorners: Quad = [
  { x: 100, y: 90 },
  { x: 910, y: 120 },
  { x: 950, y: 720 },
  { x: 70, y: 650 },
];

describe('四隅のやり直しでの位置の移し替え', () => {
  it('同じ四隅と大きさなら、位置は変わらない', () => {
    const move = recorrectPoint(oldFrame, oldFrame);
    const q = move({ x: 321, y: 456 });
    expect(q.x).toBeCloseTo(321, 6);
    expect(q.y).toBeCloseTo(456, 6);
  });

  it('四隅が同じで大きさだけ変われば、比率どおりに伸び縮みする', () => {
    const move = recorrectPoint(oldFrame, { ...oldFrame, width: 500, height: 1414 });
    const q = move({ x: 250, y: 100 });
    expect(q.x).toBeCloseTo(125, 6);
    expect(q.y).toBeCloseTo(200, 6);
  });

  it('元の写真の同じ場所を指す位置に移る', () => {
    const to: CorrectionFrame = { corners: newCorners, width: 1200, height: 849 };
    const move = recorrectPoint(oldFrame, to);
    const p = { x: 400, y: 300 };
    const inPhoto = applyHomography(homography(rectQuad(1000, 707), oldFrame.corners), p);
    const expected = applyHomography(homography(newCorners, rectQuad(1200, 849)), inPhoto);
    const q = move(p);
    expect(q.x).toBeCloseTo(expected.x, 6);
    expect(q.y).toBeCloseTo(expected.y, 6);
  });

  it('古い補正の四隅は、元の写真の同じ点として新しい補正に移る', () => {
    const to: CorrectionFrame = { corners: newCorners, width: 1200, height: 849 };
    const move = recorrectPoint(oldFrame, to);
    const forward = homography(newCorners, rectQuad(1200, 849));
    rectQuad(1000, 707).forEach((corner, i) => {
      const q = move(corner);
      const expected = applyHomography(forward, oldFrame.corners[i]);
      expect(q.x).toBeCloseTo(expected.x, 6);
      expect(q.y).toBeCloseTo(expected.y, 6);
    });
  });
});
