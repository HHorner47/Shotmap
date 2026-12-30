import type { SiteData } from '../../shared/db';
import type { PlanRoom } from '../../shared/db/rooms';
import type { Photo } from '../../shared/types';
import { toLocalInput } from '../../shared/ui/format';
import { roomPhotos } from './roomPhotos';

// 写真の一覧のまとめ方。場所ごと（部屋があれば部屋、なければ地点）か、撮影日ごと

export type PhotoGroup = {
  key: string;
  kind: 'unplaced' | 'room' | 'boundary' | 'point' | 'day';
  title: string;
  /** どの図面の場所か。場所が未定の写真と、撮影日ごとのときは null */
  planId: string | null;
  photos: Photo[];
};

export const UNPLACED = 'unplaced';

/** 場所が未定の写真を先頭に、図面の順、部屋、部屋の外の地点の順に並べる。写真のない場所は出さない */
export function groupByPlace(photos: Photo[], data: SiteData, rooms: PlanRoom[]): PhotoGroup[] {
  const pointIds = new Set(data.points.map((p) => p.id));
  const byPoint = new Map<string, Photo[]>();
  const unplaced: Photo[] = [];
  for (const photo of photos) {
    const id = photo.shot_point_id;
    if (!id || !pointIds.has(id)) {
      unplaced.push(photo);
      continue;
    }
    byPoint.set(id, [...(byPoint.get(id) ?? []), photo]);
  }

  const groups: PhotoGroup[] = [{ key: UNPLACED, kind: 'unplaced', title: '場所が未定', planId: null, photos: unplaced }];
  for (const plan of data.plans) {
    // 四隅をやり直す前の部屋は、範囲がずれているので使わない
    const active = rooms.filter((r) => r.plan_id === plan.id && r.plan_image_path === plan.image_path);
    const points = data.points.filter((p) => p.plan_id === plan.id);
    const inRooms = roomPhotos(active, points, byPoint).groups;
    const collect = (key: string) => {
      const ids = new Set((inRooms.get(key) ?? []).map((p) => p.id));
      return photos.filter((p) => p.shot_point_id !== null && ids.has(p.shot_point_id));
    };
    for (const room of active) {
      groups.push({ key: `room:${room.id}`, kind: 'room', title: room.name, planId: plan.id, photos: collect(room.id) });
    }
    groups.push({
      key: `boundary:${plan.id}`,
      kind: 'boundary',
      title: '部屋の境界・要確認',
      planId: plan.id,
      photos: collect('boundary'),
    });
    for (const point of inRooms.get('outside') ?? []) {
      groups.push({
        key: `point:${point.id}`,
        kind: 'point',
        title: point.name,
        planId: plan.id,
        photos: byPoint.get(point.id) ?? [],
      });
    }
  }
  return groups.filter((g) => g.photos.length > 0);
}

/** 撮影日ごと。日付はこの端末の時刻で決める。渡した写真の順番（新しい順）を保つ */
export function groupByDay(photos: Photo[]): PhotoGroup[] {
  const groups = new Map<string, PhotoGroup>();
  for (const photo of photos) {
    const day = toLocalInput(photo.taken_at).slice(0, 10);
    const group = groups.get(day) ?? { key: `day:${day}`, kind: 'day', title: day.replaceAll('-', '/'), planId: null, photos: [] };
    group.photos.push(photo);
    groups.set(day, group);
  }
  return [...groups.values()];
}
