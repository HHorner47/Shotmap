import type { Point } from './point';
import { GeometryError } from './homography';

// 基準点2つから、補正後の画像の位置(px)を実寸(mm)に直す（AGENTS.md 7章）。
// 2点で、回転・拡大・平行移動を決める（相似変換）。実寸の向きも画像と同じで、右が+X、下が+Y。
// 実寸の座標は保存せず、毎回ここで計算する

export type RefPoint = { x: number; y: number; xMm: number; yMm: number };
export type Calibration = { a: RefPoint; b: RefPoint };

/** plans の cal_* の8列。すべて入っているか、すべて空（spec.md 2章） */
export type CalibrationColumns = {
  cal_a_x: number | null;
  cal_a_y: number | null;
  cal_a_x_mm: number | null;
  cal_a_y_mm: number | null;
  cal_b_x: number | null;
  cal_b_y: number | null;
  cal_b_x_mm: number | null;
  cal_b_y_mm: number | null;
};

export function calibrationFromColumns(c: CalibrationColumns): Calibration | null {
  const values = [c.cal_a_x, c.cal_a_y, c.cal_a_x_mm, c.cal_a_y_mm, c.cal_b_x, c.cal_b_y, c.cal_b_x_mm, c.cal_b_y_mm];
  if (values.some((v) => v === null)) return null;
  const [ax, ay, axm, aym, bx, by, bxm, bym] = values.map(Number);
  return { a: { x: ax, y: ay, xMm: axm, yMm: aym }, b: { x: bx, y: by, xMm: bxm, yMm: bym } };
}

export function calibrationToColumns(c: Calibration | null): CalibrationColumns {
  return {
    cal_a_x: c?.a.x ?? null,
    cal_a_y: c?.a.y ?? null,
    cal_a_x_mm: c?.a.xMm ?? null,
    cal_a_y_mm: c?.a.yMm ?? null,
    cal_b_x: c?.b.x ?? null,
    cal_b_y: c?.b.y ?? null,
    cal_b_x_mm: c?.b.xMm ?? null,
    cal_b_y_mm: c?.b.yMm ?? null,
  };
}

/** 2つの基準点を、同じ位置や同じ実寸にはできない（spec.md 2章） */
export function checkCalibration(c: Calibration): void {
  const all = [c.a.x, c.a.y, c.a.xMm, c.a.yMm, c.b.x, c.b.y, c.b.xMm, c.b.yMm];
  if (all.some((v) => !Number.isFinite(v))) throw new GeometryError('基準点の値が数値ではありません');
  if (c.a.x === c.b.x && c.a.y === c.b.y) throw new GeometryError('基準点1と2が同じ位置です。離れた2点を選んでください');
  if (c.a.xMm === c.b.xMm && c.a.yMm === c.b.yMm) throw new GeometryError('基準点1と2の実寸が同じです');
}

/** 補正後の画像の位置(px)を、実寸(mm)にする */
export function toMillimeters(c: Calibration, p: Point): { xMm: number; yMm: number } {
  checkCalibration(c);
  // 複素数の掛け算と同じ形: (実寸の差) = k × (px の差)、k = s(cosθ + i sinθ)
  const dx = c.b.x - c.a.x;
  const dy = c.b.y - c.a.y;
  const dX = c.b.xMm - c.a.xMm;
  const dY = c.b.yMm - c.a.yMm;
  const den = dx * dx + dy * dy;
  const re = (dX * dx + dY * dy) / den;
  const im = (dY * dx - dX * dy) / den;
  const vx = p.x - c.a.x;
  const vy = p.y - c.a.y;
  return { xMm: c.a.xMm + re * vx - im * vy, yMm: c.a.yMm + im * vx + re * vy };
}

/** 画面と報告書では m で出す */
export const formatMeters = (mm: number, digits = 2) => `${(mm / 1000).toFixed(digits)} m`;

export function formatPosition(c: Calibration | null, p: Point): string {
  if (!c) return '基準点が未設定';
  const { xMm, yMm } = toMillimeters(c, p);
  return `X ${formatMeters(xMm)} / Y ${formatMeters(yMm)}（目安）`;
}

/** 新しい地点の名前の初期値。基準点があれば座標から作る */
export function pointNameAt(c: Calibration | null, p: Point, count: number): string {
  if (!c) return `地点${count + 1}`;
  const { xMm, yMm } = toMillimeters(c, p);
  return `地点 X${(xMm / 1000).toFixed(1)} Y${(yMm / 1000).toFixed(1)}`;
}
