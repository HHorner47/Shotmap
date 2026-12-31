import type { SiteData } from '../../shared/db';
import type { Photo } from '../../shared/types';
import { toLocalInput } from '../../shared/ui';

// 写真の検索（キーワード、階、ラベル、撮影日）。1つの現場の写真は読み込み済みなので、端末の中で絞り込む

export type SearchQuery = {
  /** 空白で区切ると、すべてを含む写真（AND） */
  keyword: string;
  floor: string;
  label: string;
  /** 撮影日の範囲。YYYY-MM-DD、空なら制限なし */
  from: string;
  to: string;
};

export const emptyQuery: SearchQuery = { keyword: '', floor: '', label: '', from: '', to: '' };

/** 全角・半角、大文字・小文字の違いを無視して比べる */
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

export type SearchHit = { photo: Photo; pointName: string | null; planName: string | null; floor: string | null };

export function searchPhotos(data: SiteData, q: SearchQuery): SearchHit[] {
  const points = new Map(data.points.map((p) => [p.id, p]));
  const plans = new Map(data.plans.map((p) => [p.id, p]));
  const words = normalize(q.keyword).split(/\s+/).filter(Boolean);

  const hits: SearchHit[] = [];
  for (const photo of data.photos) {
    const point = photo.shot_point_id ? points.get(photo.shot_point_id) : undefined;
    const plan = point ? plans.get(point.plan_id) : undefined;
    if (q.floor && plan?.floor !== q.floor) continue;
    if (q.label && photo.label !== q.label) continue;
    // 撮影日は、この端末の時刻での日付で比べる
    const day = toLocalInput(photo.taken_at).slice(0, 10);
    if (q.from && day < q.from) continue;
    if (q.to && day > q.to) continue;
    if (words.length) {
      const text = normalize(
        [photo.memo, photo.photographer, photo.label ?? '', point?.name ?? '未分類 場所が未定', plan?.name ?? '', plan?.floor ?? ''].join(' '),
      );
      if (!words.every((w) => text.includes(w))) continue;
    }
    hits.push({ photo, pointName: point?.name ?? null, planName: plan?.name ?? null, floor: plan?.floor ?? null });
  }
  return hits.sort((a, b) => b.photo.taken_at.localeCompare(a.photo.taken_at));
}

/** 階の選択肢。図面の並び順のまま、重ならないように */
export function floorsOf(data: SiteData): string[] {
  return [...new Set(data.plans.map((p) => p.floor))];
}
