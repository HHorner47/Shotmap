// 図面の拡大・移動の計算。s は倍率、(cx, cy) は表示の中心（画像のpx）

export type Zoom = { s: number; cx: number; cy: number };
export type View = { x: number; y: number; w: number; h: number };

export const MAX_ZOOM = 8;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const initialZoom = (width: number, height: number): Zoom => ({ s: 1, cx: width / 2, cy: height / 2 });

/** 表示する範囲。画像の外に出ないよう寄せる */
export function viewOf(z: Zoom, width: number, height: number): View {
  const w = width / z.s;
  const h = height / z.s;
  return { x: clamp(z.cx - w / 2, 0, width - w), y: clamp(z.cy - h / 2, 0, height - h), w, h };
}

/** 寄せた後の中心に直す。はみ出した分だけ動かそうとしても動かないようにするため */
export function normalize(z: Zoom, width: number, height: number): Zoom {
  const v = viewOf(z, width, height);
  return { s: z.s, cx: v.x + v.w / 2, cy: v.y + v.h / 2 };
}

/** 点 (px, py) を画面の同じ場所に保ったまま、倍率を s にする */
export function zoomAt(z: Zoom, s: number, width: number, height: number, px = z.cx, py = z.cy): Zoom {
  const next = clamp(s, 1, MAX_ZOOM);
  const k = z.s / next;
  return normalize({ s: next, cx: px + (z.cx - px) * k, cy: py + (z.cy - py) * k }, width, height);
}
