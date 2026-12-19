import { z } from 'zod';
import type { Quad } from '../../shared/geometry';

// 現場と図面の入力を確かめる（AGENTS.md 8章）

const name = (what: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${what}を入れてください`)
    .max(max, `${what}は${max}文字以内にしてください`);

export const siteNameSchema = name('現場名', 60);
export const planNameSchema = name('図面名', 40);
export const floorSchema = name('階', 10);
export const pointNameSchema = name('地点の名前', 40);

/** 図面の上方向の方位。北=0、東=90。360は0に直す */
export const northSchema = z.coerce
  .number({ error: '方位は数で入れてください' })
  .refine(Number.isFinite, '方位は数で入れてください')
  .transform((v) => ((v % 360) + 360) % 360);

/** 画面では m で入れてもらい、DBには mm で入れる（AGENTS.md 7章） */
export const metersToMmSchema = z
  .string()
  .trim()
  .min(1, '実寸を入れてください')
  .transform((v) => Number(v.replace(/,/g, '')))
  .refine(Number.isFinite, '実寸は数で入れてください（例: 12.5）')
  .transform((m) => Math.round(m * 1000 * 1000) / 1000);

/** DBの corners（jsonb）を読む。外から来るデータなので形を確かめる */
const pointSchema = z.object({ x: z.number().finite(), y: z.number().finite() });
export const cornersSchema = z.tuple([pointSchema, pointSchema, pointSchema, pointSchema]);

export function readCorners(value: unknown): Quad | null {
  const parsed = cornersSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function check<T>(schema: z.ZodType<T, unknown>, value: unknown): { ok: true; value: T } | { ok: false; message: string } {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  return { ok: false, message: parsed.error.issues[0]?.message ?? '入力を確かめてください' };
}
