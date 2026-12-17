import type { Site } from '../types';
import { getSupabase } from './client';

// 現場の一覧。画面の上で現場を選ぶのに、どの機能でも使う

export async function listSites(teamId: string): Promise<Site[]> {
  const { data, error } = await getSupabase()
    .from('sites')
    .select('*')
    .eq('team_id', teamId)
    .order('created_at');
  if (error) throw error;
  return data;
}
