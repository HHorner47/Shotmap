import { distance, type Point, type Quad } from './point';

// 射影変換（ホモグラフィ）。斜めから撮った図面の四隅を、真上から見た長方形に移す（AGENTS.md 7章）

/** 3x3の行列を、行の順に9つ並べたもの */
export type Matrix3 = [number, number, number, number, number, number, number, number, number];

export class GeometryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeometryError';
  }
}

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** 四角形の面積（頂点の順で符号が変わるので絶対値） */
export function quadArea(q: Quad): number {
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i];
    const b = q[(i + 1) % 4];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * 四隅が、つぶれていない凸の四角形かを確かめる。だめならエラー。
 * minArea は、つぶれたとみなす面積（px²）
 */
export function checkQuad(q: Quad, minArea = 100): void {
  if (q.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    throw new GeometryError('四隅の位置が数値ではありません');
  }
  const signs = q.map((_, i) => Math.sign(cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4])));
  if (signs.some((s) => s === 0) || !signs.every((s) => s === signs[0])) {
    throw new GeometryError('四隅が四角形になっていません。図面の角を順番どおりにタップしてください');
  }
  if (quadArea(q) < minArea) {
    throw new GeometryError('四隅が近すぎます。図面の角をタップしてください');
  }
}

/**
 * タップした4点を、左上、右上、右下、左下の順に並べ替える。
 * どの順番でタップしても使えるようにするため
 */
export function orderCorners(points: [Point, Point, Point, Point]): Quad {
  const cx = points.reduce((s, p) => s + p.x, 0) / 4;
  const cy = points.reduce((s, p) => s + p.y, 0) / 4;
  // 画像の座標は下が+yなので、角度の小さい順に並べると時計回りになる
  const sorted = [...points].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  let start = 0;
  sorted.forEach((p, i) => {
    if (p.x + p.y < sorted[start].x + sorted[start].y) start = i;
  });
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => sorted[(start + i) % 4]);
  return [a, b, c, d];
}

/** 連立一次方程式 A x = b を解く（ガウスの消去法、部分ピボット） */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    if (Math.abs(m[pivot][col]) < 1e-12) throw new GeometryError('四隅から補正の式を作れません。四隅の位置を直してください');
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r][col] / m[col][col];
      for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/** src の四隅を dst の四隅に移す行列 */
export function homography(src: Quad, dst: Quad): Matrix3 {
  const a: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solve(a, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function applyHomography(h: Matrix3, p: Point): Point {
  const w = h[6] * p.x + h[7] * p.y + h[8];
  return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

/** 長方形の四隅（左上、右上、右下、左下） */
export const rectQuad = (width: number, height: number): Quad => [
  { x: 0, y: 0 },
  { x: width, y: 0 },
  { x: width, y: height },
  { x: 0, y: height },
];

/** 用紙の縦横比。A判は長辺:短辺 = √2:1 */
export type Paper =
  | { kind: 'a-portrait' }
  | { kind: 'a-landscape' }
  | { kind: 'from-photo' }
  | { kind: 'custom'; width: number; height: number };

/** 補正後の画像の大きさ。元の写真の解像度を超えて大きくしない */
export function correctedSize(q: Quad, paper: Paper, maxSide = 3000): { width: number; height: number } {
  const w = Math.max(distance(q[0], q[1]), distance(q[3], q[2]));
  const h = Math.max(distance(q[0], q[3]), distance(q[1], q[2]));
  let ratio: number; // 横 / 縦
  switch (paper.kind) {
    case 'a-portrait':
      ratio = 1 / Math.SQRT2;
      break;
    case 'a-landscape':
      ratio = Math.SQRT2;
      break;
    case 'from-photo':
      ratio = w / h;
      break;
    case 'custom':
      if (!(paper.width > 0 && paper.height > 0)) throw new GeometryError('縦横の比率は0より大きい数にしてください');
      ratio = paper.width / paper.height;
      break;
  }
  const long = Math.min(maxSide, Math.round(Math.max(w, h)));
  return ratio >= 1
    ? { width: long, height: Math.max(1, Math.round(long / ratio)) }
    : { width: Math.max(1, Math.round(long * ratio)), height: long };
}

type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/**
 * 元の画像の quad の部分を、width x height の長方形に補正した画素を作る。
 * 補正後の各画素について元の画像の位置を求め、周りの4画素から色を決める（双線形補間）
 */
export function warpPixels(src: Pixels, quad: Quad, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  checkQuad(quad, 0);
  const back = homography(rectQuad(width, height), quad);
  const out = new Uint8ClampedArray(width * height * 4);
  const sw = src.width;
  const sh = src.height;
  const s = src.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // 画素の中心を使う
      const px = x + 0.5;
      const py = y + 0.5;
      const w = back[6] * px + back[7] * py + back[8];
      const fx = (back[0] * px + back[1] * py + back[2]) / w - 0.5;
      const fy = (back[3] * px + back[4] * py + back[5]) / w - 0.5;
      const o = (y * width + x) * 4;
      if (fx < -0.5 || fy < -0.5 || fx > sw - 0.5 || fy > sh - 0.5) {
        out[o] = out[o + 1] = out[o + 2] = 255;
        out[o + 3] = 255;
        continue;
      }
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx)));
      const y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const ax = Math.max(0, Math.min(1, fx - x0));
      const ay = Math.max(0, Math.min(1, fy - y0));
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      for (let c = 0; c < 4; c++) {
        const top = s[i00 + c] + (s[i10 + c] - s[i00 + c]) * ax;
        const bottom = s[i01 + c] + (s[i11 + c] - s[i01 + c]) * ax;
        out[o + c] = top + (bottom - top) * ay;
      }
    }
  }
  return out;
}
