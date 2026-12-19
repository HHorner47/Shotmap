import { firstUpdated, getSupabase } from '../../shared/db';
import type { Photo, Report, ReportPhoto } from '../../shared/types';
import { changedPositions } from './order';

// 報告書のDB操作。メモは photos.memo を使うので、報告書で直すと元の写真のメモも変わる（spec.md 2章）

export async function listReports(siteId: string): Promise<Report[]> {
  const { data, error } = await getSupabase()
    .from('reports')
    .select('*')
    .eq('site_id', siteId)
    .order('report_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function createReport(siteId: string, input: { title: string; author: string; report_date: string }): Promise<Report> {
  const { data, error } = await getSupabase()
    .from('reports')
    .insert({ site_id: siteId, ...input })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateReport(
  report: Report,
  patch: { title?: string; author?: string; report_date?: string },
): Promise<Report> {
  const { data, error } = await getSupabase()
    .from('reports')
    .update(patch)
    .eq('id', report.id)
    .eq('updated_at', report.updated_at)
    .select();
  if (error) throw error;
  return firstUpdated(data);
}

/** 載せる写真の一覧も消える。写真は残る（spec.md 4章） */
export async function deleteReport(report: Report): Promise<void> {
  const { error } = await getSupabase().from('reports').delete().eq('id', report.id);
  if (error) throw error;
}

export async function listReportPhotos(reportId: string): Promise<ReportPhoto[]> {
  const { data, error } = await getSupabase()
    .from('report_photos')
    .select('*')
    .eq('report_id', reportId)
    .order('position');
  if (error) throw error;
  return data;
}

/**
 * 写真を報告書の最後に足す。未分類の写真は入れない（spec.md 8章）。
 * すでに入っている写真は飛ばす（同じ写真は1回だけ）
 */
export async function addToReport(report: Report, current: ReportPhoto[], photos: Photo[]): Promise<number> {
  const inReport = new Set(current.map((r) => r.photo_id));
  const adding = photos.filter((p) => p.shot_point_id && !inReport.has(p.id));
  if (!adding.length) return 0;
  const start = current.reduce((max, r) => Math.max(max, r.position + 1), 0);
  const { error } = await getSupabase()
    .from('report_photos')
    .insert(adding.map((p, i) => ({ report_id: report.id, photo_id: p.id, site_id: report.site_id, position: start + i })));
  if (error) throw error;
  return adding.length;
}

export async function removeFromReport(reportId: string, photoId: string): Promise<void> {
  const { error } = await getSupabase().from('report_photos').delete().eq('report_id', reportId).eq('photo_id', photoId);
  if (error) throw error;
}

/** 並べ替え。変わる行を1回の upsert でまとめて送る（spec.md 8章） */
export async function reorder(report: Report, current: ReportPhoto[], orderedPhotoIds: string[]): Promise<void> {
  const changes = changedPositions(current, orderedPhotoIds);
  if (!changes.length) return;
  const { error } = await getSupabase()
    .from('report_photos')
    .upsert(
      changes.map((c) => ({ report_id: report.id, photo_id: c.photo_id, site_id: report.site_id, position: c.position })),
      { onConflict: 'report_id,photo_id' },
    );
  if (error) throw error;
}

export async function updateMemo(photo: Photo, memo: string): Promise<Photo> {
  const { data, error } = await getSupabase()
    .from('photos')
    .update({ memo })
    .eq('id', photo.id)
    .eq('updated_at', photo.updated_at)
    .select();
  if (error) throw error;
  return firstUpdated(data);
}
