import { z } from 'zod';

// フォームの入力を確かめる（AGENTS.md 8章）。DBの check と同じく、空白だけの名前は通さない

const name = (what: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${what}を入れてください`)
    .max(max, `${what}は${max}文字以内にしてください`);

export const emailSchema = z.email('メールアドレスの形で入れてください');
export const passwordSchema = z.string().min(6, 'パスワードは6文字以上にしてください');
export const teamNameSchema = name('チーム名', 40);
export const displayNameSchema = name('表示名', 30);
export const inviteCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.uuid('招待コードの形が違います。届いたコードをそのまま貼り付けてください'));

/** 失敗したときは最初のエラーの文を返す */
export function check<T>(schema: z.ZodType<T>, value: unknown): { ok: true; value: T } | { ok: false; message: string } {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  return { ok: false, message: parsed.error.issues[0]?.message ?? '入力を確かめてください' };
}
