// 画像上の位置。補正後の図面では、左上が原点、右が+x、下が+y（AGENTS.md 7章）

export type Point = { x: number; y: number };

/** 四隅。左上、右上、右下、左下の順（spec.md 2章 plans.corners） */
export type Quad = [Point, Point, Point, Point];

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 画像の範囲内か（spec.md 8章「撮影地点が図面の画像の範囲内にあること」） */
export function insideImage(p: Point, width: number, height: number): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height;
}

/** 範囲の外にはみ出した位置を、範囲の端に寄せる */
export function clampToImage(p: Point, width: number, height: number): Point {
  return { x: Math.min(width, Math.max(0, p.x)), y: Math.min(height, Math.max(0, p.y)) };
}
