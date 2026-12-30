import { useState } from 'react';
import type { PlanRoom } from '../../shared/db/rooms';
import { SNAP_RADIUS_PX, arrowAngle, nearestWithin } from '../../shared/geometry';
import type { Photo, Plan, ShotPoint } from '../../shared/types';
import { DirectionWedge, ErrorBox, ImageStage, Pin, pinIdOf, useSignedUrl } from '../../shared/ui';
import { RoomLayer, roomIdOf, roomZoom } from '../../shared/ui/RoomLayer';
import { roomPhotos } from './roomPhotos';

// 図面1枚と、その上のピンと部屋。押した場所を親に知らせ、親が写真の一覧を絞る

/** 図面で選んだ場所。null は選んでいない */
export type PlaceSelection = { kind: 'room' | 'point'; id: string } | null;

export function PlanView({
  plan,
  points,
  photos,
  rooms,
  selection,
  onSelect,
}: {
  plan: Plan;
  /** この図面の地点 */
  points: ShotPoint[];
  photos: Photo[];
  /** この図面の部屋 */
  rooms: PlanRoom[];
  selection: PlaceSelection;
  onSelect: (selection: PlaceSelection) => void;
}) {
  const image = useSignedUrl('plans', plan.image_path);
  const [showNames, setShowNames] = useState(false);

  const byPoint = new Map<string, Photo[]>();
  for (const photo of photos) {
    if (photo.shot_point_id) byPoint.set(photo.shot_point_id, [...(byPoint.get(photo.shot_point_id) ?? []), photo]);
  }
  const visible = points.filter((p) => p.planned || byPoint.has(p.id));
  const { counts } = roomPhotos(rooms, visible, byPoint);
  const room = selection?.kind === 'room' ? rooms.find((r) => r.id === selection.id) : undefined;
  // 地点ごとに、写真のある向き（45°ずつにまとめる）
  const wedges = visible.flatMap((p) => {
    const angles = new Set(
      (byPoint.get(p.id) ?? []).flatMap((photo) =>
        photo.direction_deg === null ? [] : [(Math.round(arrowAngle(photo.direction_deg, plan.north_deg) / 45) * 45) % 360],
      ),
    );
    return [...angles].map((angle) => ({ key: `${p.id}-${angle}`, x: p.x, y: p.y, angle }));
  });

  return (
    <div>
      {image.error && <ErrorBox message={image.error} />}
      <ImageStage
        // 部屋を選んだら、その部屋に合わせて拡大し直す
        key={`${plan.id}:${room?.id ?? ''}`}
        startZoom={room && roomZoom(room, plan.width, plan.height)}
        src={image.url}
        width={plan.width}
        height={plan.height}
        label={`図面「${plan.name}」`}
        // スマホの縦長の図面で、写真の一覧が画面の外に押し出されないようにする
        className="max-lg:[&_svg]:max-h-[45dvh]"
        onTap={(p, target, unit) => {
          const pointId = pinIdOf(target) ?? nearestWithin(p, visible, SNAP_RADIUS_PX * unit)?.id;
          if (pointId) return onSelect({ kind: 'point', id: pointId });
          const roomId = roomIdOf(target);
          onSelect(roomId ? { kind: 'room', id: roomId } : null);
        }}
      >
        {(unit) => (
          <>
            <RoomLayer rooms={rooms} unit={unit} selected={room?.id} counts={counts} showNames={showNames} />
            {wedges.map((w) => (
              <DirectionWedge key={w.key} x={w.x} y={w.y} angle={w.angle} unit={unit} />
            ))}
            {visible.map((p) => (
              <Pin
                key={p.id}
                point={p}
                unit={unit}
                count={byPoint.get(p.id)?.length ?? 0}
                selected={selection?.kind === 'point' && selection.id === p.id}
              />
            ))}
          </>
        )}
      </ImageStage>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          {rooms.length > 0 ? 'ピンか部屋' : 'ピン'}を押すと写真を絞れます。点線は撮影予定の地点です。
        </p>
        {rooms.length > 0 && (
          <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              className="size-5 accent-red-600"
              checked={showNames}
              onChange={(event) => setShowNames(event.target.checked)}
            />
            部屋名を表示
          </label>
        )}
      </div>
    </div>
  );
}
