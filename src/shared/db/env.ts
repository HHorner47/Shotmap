import { z } from 'zod';

// Supabaseの接続設定を .env から読み、形を確かめる。
// VITE_ で始まる値はブラウザに公開されるので、秘密のキーが入っていたら使わずに止める（AGENTS.md 9章）

const envSchema = z.object({
  VITE_SUPABASE_URL: z.url({
    protocol: /^https?$/,
    error: 'VITE_SUPABASE_URL に http(s) で始まるURLを入れてください',
  }),
  VITE_SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: 'VITE_SUPABASE_PUBLISHABLE_KEY が未設定です' })
    .trim()
    .min(1, 'VITE_SUPABASE_PUBLISHABLE_KEY が空です'),
});

const jwtPayloadSchema = z.object({ role: z.string() });

export type SupabaseEnv =
  | { ok: true; url: string; key: string }
  | { ok: false; message: string };

/** 公開してはいけないキー（新しい形式の secret key と、古い形式の service_role キー）なら true */
export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;

  // 古い形式のキーはJWT。真ん中の部分に role が入っている
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = jwtPayloadSchema.safeParse(JSON.parse(atob(base64)));
    return payload.success && payload.data.role === 'service_role';
  } catch {
    // JWTとして読めないキーは、ここでは判定しない（Supabase側で弾かれる）
    return false;
  }
}

export function readSupabaseEnv(env: unknown): SupabaseEnv {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, message: first ? first.message : 'Supabaseの設定を読めません' };
  }

  const key = parsed.data.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (isSecretKey(key)) {
    return {
      ok: false,
      message: 'VITE_SUPABASE_PUBLISHABLE_KEY に秘密のキーが入っています。公開用のキー（Publishable key）に替えてください',
    };
  }

  return { ok: true, url: parsed.data.VITE_SUPABASE_URL, key };
}
