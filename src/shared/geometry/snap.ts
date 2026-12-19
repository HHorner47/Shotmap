import { distance, type Point } from './point';

// タップした位置の近くに地点があれば、その地点に吸い付ける（撮影予定地点の吸着）

/** 吸着する範囲（画面のpx）。指で押せる大きさ（44px）の半分より少し大きくする */
export const SNAP_RADIUS_PX = 28;

/** radius（画像のpx）以内でいちばん近いものを返す。なければ null */
export function nearestWithin<T extends Point>(tap: Point, items: readonly T[], radius: number): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const item of items) {
    const d = distance(tap, item);
    if (d <= radius && d < bestDistance) {
      best = item;
      bestDistance = d;
    }
  }
  return best;
}
