import { applyHomography, homography, rectQuad, GeometryError } from './homography';
import type { Point, Quad } from './point';

// 四隅をやり直したときに、古い補正後の画像の位置(px)を、新しい補正後の画像の位置(px)に移す。
// 古い補正後の画像 → 元の写真 → 新しい補正後の画像、の順に射影変換をつなぐ（AGENTS.md 7章）

/** ゆがみ補正1回分。元の写真での四隅と、補正後の画像の大きさ */
export type CorrectionFrame = { corners: Quad; width: number; height: number };

/** 古い補正での位置を、新しい補正での位置に移す関数を返す */
export function recorrectPoint(from: CorrectionFrame, to: CorrectionFrame): (p: Point) => Point {
  const back = homography(rectQuad(from.width, from.height), from.corners);
  const forward = homography(to.corners, rectQuad(to.width, to.height));
  return (p) => {
    const q = applyHomography(forward, applyHomography(back, p));
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) {
      throw new GeometryError('地点の位置を新しい四隅に合わせられません。四隅の位置を直してください');
    }
    return q;
  };
}
