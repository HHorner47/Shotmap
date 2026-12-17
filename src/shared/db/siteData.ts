import type { Photo, Plan, ShotPoint } from '../types';
import { getSupabase } from './client';

// 1つの現場の図面、撮影地点、写真をまとめて読む。図面の表示、写真の追加、検索で使う

export type SiteData = {
  plans: Plan[];
  points: ShotPoint[];
  /** 新しい順 */
  photos: Photo[];
};

export async function loadSiteData(siteId: string): Promise<SiteData> {
  const db = getSupabase();
  const [plans, points, photos] = await Promise.all([
    db.from('plans').select('*').eq('site_id', siteId).order('floor').order('created_at'),
    db.from('shot_points').select('*').eq('site_id', siteId).order('created_at'),
    db.from('photos').select('*').eq('site_id', siteId).order('taken_at', { ascending: false }),
  ]);
  if (plans.error) throw plans.error;
  if (points.error) throw points.error;
  if (photos.error) throw photos.error;
  return { plans: plans.data, points: points.data, photos: photos.data };
}
