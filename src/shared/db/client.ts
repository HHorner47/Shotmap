import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { readSupabaseEnv } from './env';

// Supabaseのクライアントはアプリ全体で1つだけ作る。
// 最初に使われたときに作るので、.env がなくても画面は開く（使った時点でエラーになる）
// DBから作った型（spec.md 9章）を付けるので、列名の間違いは型チェックで見つかる

export type Db = SupabaseClient<Database>;

let client: Db | null = null;

export function getSupabase(): Db {
  if (client) return client;

  const env = readSupabaseEnv(import.meta.env);
  if (!env.ok) {
    throw new Error(`Supabaseに接続できません: ${env.message}（.env.example を写して .env を作ってください）`);
  }

  client = createClient<Database>(env.url, env.key);
  return client;
}
