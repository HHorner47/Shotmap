import { z } from 'zod';

// 写真の入力を確かめる（AGENTS.md 8章）

export const pointNameSchema = z
  .string()
  .trim()
  .min(1, '地点の名前を入れてください')
  .max(40, '地点の名前は40文字以内にしてください');

/** 撮影者の名前。写真ごとに文字で残す（spec.md 2章）。空でもよい */
export const photographerSchema = z.string().trim().max(30, '撮影者は30文字以内にしてください');

export const memoSchema = z.string().trim().max(500, 'メモは500文字以内にしてください');

export function check<T>(schema: z.ZodType<T, unknown>, value: unknown): { ok: true; value: T } | { ok: false; message: string } {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  return { ok: false, message: parsed.error.issues[0]?.message ?? '入力を確かめてください' };
}
