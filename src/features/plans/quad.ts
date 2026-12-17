import { checkQuad, orderCorners, type Point, type Quad } from '../../shared/geometry';

/** 4点がそろい、四角形になっていれば並べ替えた四隅を返す */
export function quadFrom(points: Point[]): Quad | null {
  if (points.length !== 4) return null;
  const [a, b, c, d] = points;
  const quad = orderCorners([a, b, c, d]);
  try {
    checkQuad(quad);
    return quad;
  } catch {
    return null;
  }
}
