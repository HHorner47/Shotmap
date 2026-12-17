import type { Session } from '@supabase/supabase-js';
import { getSupabase } from './client';

// ログイン状態を見張る。画面全体（App）が使う。ログインの画面そのものは features/team にある

export function watchSession(onChange: (session: Session | null) => void): () => void {
  const supabase = getSupabase();
  let active = true;
  void supabase.auth.getSession().then(({ data }) => {
    if (active) onChange(data.session);
  });
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (active) onChange(session);
  });
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}
