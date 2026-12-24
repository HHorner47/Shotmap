import type { PlanRoom } from '../../shared/db/rooms';
import { classifyPointInPolygon } from '../../shared/geometry/polygon';
import type { Photo, ShotPoint } from '../../shared/types';

export function roomPhotos(rooms: PlanRoom[], points: ShotPoint[], photos: Map<string, Photo[]>) {
  const groups = new Map<string, ShotPoint[]>();
  const counts = new Map<string, number>();
  for (const point of points) {
    const hits = rooms.filter(room => classifyPointInPolygon(point, room.vertices) !== 'outside');
    const key = hits.length > 1 ? 'boundary' : hits[0]?.id ?? 'outside';
    const list = groups.get(key) ?? [];
    list.push(point);
    groups.set(key, list);
    counts.set(key, (counts.get(key) ?? 0) + (photos.get(point.id)?.length ?? 0));
  }
  return { groups, counts };
}
