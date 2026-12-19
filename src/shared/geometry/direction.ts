// 向き（方位）の計算。北=0、東=90の時計回りで、0以上360未満。未設定は null（0は北なので使わない）（AGENTS.md 7章）

export type DirectionSource = 'exif' | 'compass' | 'manual';

export const DIRECTION_SOURCES: readonly DirectionSource[] = ['exif', 'compass', 'manual'];

export const DIRECTION_SOURCE_NAMES: Record<DirectionSource, string> = {
  exif: '写真の方位情報',
  compass: 'コンパス（撮影直後）',
  manual: '手で設定',
};

/** DBの direction_source（text）を読む。知らない値は null */
export function toDirectionSource(value: string | null): DirectionSource | null {
  return DIRECTION_SOURCES.find((s) => s === value) ?? null;
}

const NAMES = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'] as const;

/** 0以上360未満にする。360は0、-90は270 */
export function normalizeDeg(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  // -0 や 360 になる丸め誤差をなくす
  return d === 360 || Object.is(d, -0) ? 0 : d;
}

/** 図面の上の矢印の角度。direction_deg - north_deg（マイナスなら360を足す） */
export function arrowAngle(directionDeg: number, northDeg: number): number {
  return normalizeDeg(directionDeg - northDeg);
}

/** 8方位の名前。null は「未設定」 */
export function directionName(deg: number | null): string {
  if (deg === null) return '未設定';
  return NAMES[Math.round(normalizeDeg(deg) / 45) % 8];
}

/** 東（90°） */
export function directionLabel(deg: number | null): string {
  if (deg === null) return '未設定';
  return `${directionName(deg)}（${Math.round(normalizeDeg(deg)) % 360}°）`;
}

/** 角度の平均。350°と10°の平均は0°（足して2で割ると180°になってしまう） */
export function circularMean(degs: readonly number[]): number | null {
  if (!degs.length) return null;
  let x = 0;
  let y = 0;
  for (const d of degs) {
    const r = (d * Math.PI) / 180;
    x += Math.sin(r);
    y += Math.cos(r);
  }
  if (Math.hypot(x, y) < 1e-9) return null;
  return normalizeDeg((Math.atan2(x, y) * 180) / Math.PI);
}

/**
 * スマホの傾き（DeviceOrientation の alpha, beta, gamma）から、背面カメラが向いている方位を出す。
 * alpha は反時計回りなので、そのまま方位にはならない。
 * スマホを立てて構えたときは背面の向き、平らに置いたときは画面の上の向きを使う
 */
export function headingFromOrientation(alpha: number, beta: number, gamma: number, screenAngle = 0): number {
  const r = Math.PI / 180;
  const cA = Math.cos(alpha * r);
  const sA = Math.sin(alpha * r);
  const cB = Math.cos(beta * r);
  const sB = Math.sin(beta * r);
  const cG = Math.cos(gamma * r);
  const sG = Math.sin(gamma * r);
  // 背面カメラの向き（-z方向）を、地面に映した成分
  const vx = -(cA * sG + cG * sA * sB);
  const vy = -(sA * sG - cA * cG * sB);
  if (Math.hypot(vx, vy) > 0.35) return normalizeDeg(Math.atan2(vx, vy) / r);
  return normalizeDeg(Math.atan2(-cB * sA, cA * cB) / r + screenAngle);
}
