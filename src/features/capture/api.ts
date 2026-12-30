import {
  firstUpdated,
  getSupabase,
  newId,
  removeFilesQuietly,
  storagePaths,
  uploadImage,
} from '../../shared/db';
import { insideImage } from '../../shared/geometry';
import type { Photo, Plan, TablesInsert } from '../../shared/types';

// 写真の追加と変更

/** 写真の場所。既存の地点か、タップした位置に新しく作る地点 */
export type Place =
  | { kind: 'point'; pointId: string }
  | { kind: 'new'; planId: string; x: number; y: number; name: string };

/** 写真の列のうち、画面で入れるもの */
export type PhotoFields = Omit<
  TablesInsert<'photos'>,
  'id' | 'site_id' | 'shot_point_id' | 'image_path' | 'thumb_path' | 'created_at' | 'updated_at'
>;

/** 新しい地点を作るなら作り、写真に入れる地点の id を返す */
async function resolvePlace(
  place: Place | null,
  plans: Plan[],
): Promise<{ pointId: string | null; createdPointId: string | null }> {
  if (!place) return { pointId: null, createdPointId: null };
  if (place.kind === 'point') return { pointId: place.pointId, createdPointId: null };
  const plan = plans.find((p) => p.id === place.planId);
  if (!plan) throw new Error('図面が見つかりません。読み込み直してください');
  if (!insideImage(place, plan.width, plan.height)) throw new Error('場所が図面の外です。図面の中をタップしてください');
  const { data, error } = await getSupabase()
    .from('shot_points')
    .insert({ site_id: plan.site_id, plan_id: plan.id, name: place.name, x: place.x, y: place.y, planned: false })
    .select('id')
    .single();
  if (error) throw error;
  return { pointId: data.id, createdPointId: data.id };
}

async function removePointQuietly(pointId: string | null) {
  if (!pointId) return;
  await getSupabase().from('shot_points').delete().eq('id', pointId);
}

/** 登録の順番: idを作る → 画像を保存 → DBに追加。追加に失敗したら画像を消す（spec.md 5章） */
export async function addPhoto(input: {
  siteId: string;
  image: Blob;
  thumb: Blob;
  place: Place | null;
  plans: Plan[];
  fields: PhotoFields;
}): Promise<Photo> {
  const id = newId();
  const imagePath = storagePaths.photoImage(input.siteId, id);
  const thumbPath = storagePaths.photoThumb(input.siteId, id);
  const uploaded: string[] = [];
  let createdPointId: string | null = null;
  try {
    await uploadImage('photos', imagePath, input.image);
    uploaded.push(imagePath);
    await uploadImage('photos', thumbPath, input.thumb);
    uploaded.push(thumbPath);
    const resolved = await resolvePlace(input.place, input.plans);
    createdPointId = resolved.createdPointId;
    const { data, error } = await getSupabase()
      .from('photos')
      .insert({
        ...input.fields,
        id,
        site_id: input.siteId,
        shot_point_id: resolved.pointId,
        image_path: imagePath,
        thumb_path: thumbPath,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  } catch (error) {
    await removePointQuietly(createdPointId);
    await removeFilesQuietly('photos', uploaded);
    throw error;
  }
}

/**
 * 読み込んだときの updated_at を条件にして、他の人の変更を上書きしない（spec.md 6章）。
 * 未分類に戻すときは、報告書からも外す（spec.md 8章）
 */
export async function updatePhoto(
  photo: Photo,
  input: { place: Place | null; plans: Plan[]; fields: Partial<PhotoFields> },
): Promise<Photo> {
  const resolved = await resolvePlace(input.place, input.plans);
  let updated: Photo;
  try {
    const { data, error } = await getSupabase()
      .from('photos')
      .update({ ...input.fields, shot_point_id: resolved.pointId })
      .eq('id', photo.id)
      .eq('updated_at', photo.updated_at)
      .select();
    if (error) throw error;
    updated = firstUpdated(data);
  } catch (error) {
    await removePointQuietly(resolved.createdPointId);
    throw error;
  }
  if (photo.shot_point_id && !updated.shot_point_id) {
    const { error } = await getSupabase().from('report_photos').delete().eq('photo_id', photo.id);
    if (error) throw new Error(`場所を未定に戻しましたが、報告書から外せませんでした。報告書の画面で外してください（${error.message}）`);
  }
  return updated;
}

/**
 * 写真を消す。報告書からは外部キーで自動的に外れる（spec.md 4章）。
 * 行を消した後に画像を消す。画像が消せなくても、行がないので画面には出ない
 */
export async function deletePhoto(photo: Photo): Promise<void> {
  const { data, error } = await getSupabase().from('photos').delete().eq('id', photo.id).select('id');
  if (error) throw error;
  if (!data.length) throw new Error('写真が見つかりません。他の人が先に消したかもしれません。読み込み直してください');
  await removeFilesQuietly('photos', [photo.image_path, photo.thumb_path]);
}
