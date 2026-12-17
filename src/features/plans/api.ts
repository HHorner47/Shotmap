import {
  firstUpdated,
  getSupabase,
  newId,
  removeFiles,
  removeFilesQuietly,
  storagePaths,
  uploadImage,
} from '../../shared/db';
import { calibrationToColumns, insideImage, type Calibration, type Quad } from '../../shared/geometry';
import type { Plan, ShotPoint, Site } from '../../shared/types';

// 現場と図面のDB操作

export async function createSite(teamId: string, name: string): Promise<Site> {
  const { data, error } = await getSupabase().from('sites').insert({ team_id: teamId, name }).select().single();
  if (error) throw error;
  return data;
}

export async function renameSite(site: Site, name: string): Promise<Site> {
  const { data, error } = await getSupabase()
    .from('sites')
    .update({ name })
    .eq('id', site.id)
    .eq('updated_at', site.updated_at)
    .select();
  if (error) throw error;
  return firstUpdated(data);
}

/** 図面、写真、報告書のどれかがあれば消せない（spec.md 4章） */
export async function deleteSite(siteId: string): Promise<void> {
  const { error } = await getSupabase().from('sites').delete().eq('id', siteId);
  if (error) throw error;
}

export async function listPlans(siteId: string): Promise<Plan[]> {
  const { data, error } = await getSupabase()
    .from('plans')
    .select('*')
    .eq('site_id', siteId)
    .order('floor')
    .order('created_at');
  if (error) throw error;
  return data;
}

export async function countShotPoints(planId: string): Promise<number> {
  const { count, error } = await getSupabase()
    .from('shot_points')
    .select('id', { count: 'exact', head: true })
    .eq('plan_id', planId);
  if (error) throw error;
  return count ?? 0;
}

export type NewPlan = {
  siteId: string;
  name: string;
  floor: string;
  original: Blob;
  corrected: Blob;
  width: number;
  height: number;
  corners: Quad;
};

/** 登録の順番: idを作る → 画像を保存 → DBに追加。追加に失敗したら画像を消す（spec.md 5章） */
export async function createPlan(input: NewPlan): Promise<Plan> {
  const id = newId();
  const originalPath = storagePaths.planOriginal(input.siteId, id);
  const correctedPath = storagePaths.planCorrected(input.siteId, id);
  const uploaded: string[] = [];
  try {
    await uploadImage('plans', originalPath, input.original);
    uploaded.push(originalPath);
    await uploadImage('plans', correctedPath, input.corrected);
    uploaded.push(correctedPath);
    const { data, error } = await getSupabase()
      .from('plans')
      .insert({
        id,
        site_id: input.siteId,
        name: input.name,
        floor: input.floor,
        original_image_path: originalPath,
        image_path: correctedPath,
        width: input.width,
        height: input.height,
        corners: input.corners,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  } catch (error) {
    await removeFilesQuietly('plans', uploaded);
    throw error;
  }
}

/**
 * ゆがみ補正のやり直し。新しいファイル名で保存し、DBの更新が成功してから古いファイルを消す（spec.md 5章）
 */
export async function replaceCorrection(
  plan: Plan,
  input: { corrected: Blob; width: number; height: number; corners: Quad },
): Promise<Plan> {
  const path = storagePaths.planCorrected(plan.site_id, plan.id);
  await uploadImage('plans', path, input.corrected);
  let updated: Plan;
  try {
    const { data, error } = await getSupabase()
      .from('plans')
      .update({ image_path: path, width: input.width, height: input.height, corners: input.corners })
      .eq('id', plan.id)
      .eq('updated_at', plan.updated_at)
      .select();
    if (error) throw error;
    updated = firstUpdated(data);
  } catch (error) {
    await removeFilesQuietly('plans', [path]);
    throw error;
  }
  await removeFilesQuietly('plans', [plan.image_path]);
  return updated;
}

export async function updatePlan(
  plan: Plan,
  patch: { name?: string; floor?: string; north_deg?: number; calibration?: Calibration | null },
): Promise<Plan> {
  const { calibration, ...rest } = patch;
  const { data, error } = await getSupabase()
    .from('plans')
    .update({ ...rest, ...(calibration !== undefined ? calibrationToColumns(calibration) : {}) })
    .eq('id', plan.id)
    .eq('updated_at', plan.updated_at)
    .select();
  if (error) throw error;
  return firstUpdated(data);
}

/** 写真がなければ地点ごと消える。写真があれば消せない（spec.md 4章）。行を消した後に画像を消す */
export async function deletePlan(plan: Plan): Promise<void> {
  const { error } = await getSupabase().from('plans').delete().eq('id', plan.id);
  if (error) throw error;
  await removeFiles('plans', [plan.original_image_path, plan.image_path]).catch(() => undefined);
}

export async function listShotPoints(planId: string): Promise<ShotPoint[]> {
  const { data, error } = await getSupabase()
    .from('shot_points')
    .select('*')
    .eq('plan_id', planId)
    .order('created_at');
  if (error) throw error;
  return data;
}

/** 撮影地点が図面の画像の範囲内にあることは、DBでは確かめられないのでここで確かめる（spec.md 8章） */
function checkInside(plan: Plan, p: { x: number; y: number }) {
  if (!insideImage(p, plan.width, plan.height)) throw new Error('地点が図面の外にあります。図面の中をタップしてください');
}

export async function createShotPoint(
  plan: Plan,
  input: { name: string; x: number; y: number; planned: boolean },
): Promise<ShotPoint> {
  checkInside(plan, input);
  const { data, error } = await getSupabase()
    .from('shot_points')
    .insert({ site_id: plan.site_id, plan_id: plan.id, ...input })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateShotPoint(
  plan: Plan,
  point: ShotPoint,
  patch: { name?: string; planned?: boolean; x?: number; y?: number },
): Promise<ShotPoint> {
  checkInside(plan, { x: patch.x ?? point.x, y: patch.y ?? point.y });
  const { data, error } = await getSupabase()
    .from('shot_points')
    .update(patch)
    .eq('id', point.id)
    .eq('updated_at', point.updated_at)
    .select();
  if (error) throw error;
  return firstUpdated(data);
}

/** 写真があれば消せない（spec.md 4章） */
export async function deleteShotPoint(point: ShotPoint): Promise<void> {
  const { error } = await getSupabase().from('shot_points').delete().eq('id', point.id);
  if (error?.code === '23503') {
    throw new Error('写真がある地点は消せません。予定地点をやめるだけなら「撮影予定」のチェックを外して保存します');
  }
  if (error) throw error;
}
