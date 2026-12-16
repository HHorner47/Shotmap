import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readSupabaseEnv } from './env';

// Supabaseのクライアントはアプリ全体で1つだけ作る。
// 最初に使われたときに作るので、.env がなくても画面は開く（使った時点でエラーになる）

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;

  const env = readSupabaseEnv(import.meta.env);
  if (!env.ok) {
    throw new Error(`Supabaseに接続できません: ${env.message}（.env.example を写して .env を作ってください）`);
  }

  client = createClient(env.url, env.key);
  return client;
}
