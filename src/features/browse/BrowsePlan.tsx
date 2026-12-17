import { useState } from 'react';
import type { SiteData } from '../../shared/db';
import { SNAP_RADIUS_PX, arrowAngle, calibrationFromColumns, formatPosition, nearestWithin } from '../../shared/geometry';
import type { Photo } from '../../shared/types';
import { Button, DirectionWedge, Empty, ErrorBox, ImageStage, Pin, pinIdOf, useSignedUrl } from '../../shared/ui';
import { PhotoDetail } from './PhotoDetail';
import { PhotoThumbs } from './PhotoThumbs';

// 「図面」の画面。図面の上に、写真のある地点と撮影予定地点を出す。
// 地点を押すと、その地点の写真が並ぶ。PCでは図面と写真を横に並べる

export function BrowsePlan({ data, onEditPhoto }: { data: SiteData; onEditPhoto: (photo: Photo) => void }) {
  const [planId, setPlanId] = useState<string | null>(null);
  const [pointId, setPointId] = useState<string | null>(null);
  const [photoId, setPhotoId] = useState<string | null>(null);

  const plan = data.plans.find((p) => p.id === planId) ?? data.plans[0] ?? null;
  const image = useSignedUrl('plans', plan?.image_path ?? null);

  if (!plan) {
    return (
      <div className="p-4">
        <Empty>図面がありません。「現場と図面」で図面を追加してください。</Empty>
      </div>
    );
  }

  const byPoint = new Map<string, Photo[]>();
  for (const photo of data.photos) {
    if (!photo.shot_point_id) continue;
    const list = byPoint.get(photo.shot_point_id) ?? [];
    list.push(photo);
    byPoint.set(photo.shot_point_id, list);
  }
  const points = data.points.filter((p) => p.plan_id === plan.id && (p.planned || byPoint.has(p.id)));
  const point = points.find((p) => p.id === pointId) ?? null;
  const pointPhotos = point ? [...(byPoint.get(point.id) ?? [])].sort((a, b) => a.taken_at.localeCompare(b.taken_at)) : [];
  const openPhoto = data.photos.find((p) => p.id === photoId) ?? null;
  const calibration = calibrationFromColumns(plan);
  // 地点ごとに、写真のある向き（45°ずつにまとめる）
  const wedges = points.flatMap((p) => {
    const angles = new Set(
      (byPoint.get(p.id) ?? []).flatMap((photo) =>
        photo.direction_deg === null ? [] : [(Math.round(arrowAngle(photo.direction_deg, plan.north_deg) / 45) * 45) % 360],
      ),
    );
    return [...angles].map((angle) => ({ key: `${p.id}-${angle}`, x: p.x, y: p.y, angle }));
  });

  return (
    <div className="flex flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="図面">
        {data.plans.map((p) => (
          <Button
            key={p.id}
            variant={p.id === plan.id ? 'primary' : 'secondary'}
            aria-pressed={p.id === plan.id}
            onClick={() => {
              setPlanId(p.id);
              setPointId(null);
            }}
          >
            {p.floor} {p.name}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          {image.error && <ErrorBox message={image.error} />}
          <ImageStage
            src={image.url}
            width={plan.width}
            height={plan.height}
            label={`図面「${plan.name}」`}
            onTap={(p, target, unit) => {
              setPointId(pinIdOf(target) ?? nearestWithin(p, points, SNAP_RADIUS_PX * unit)?.id ?? null);
            }}
          >
            {(unit) => (
              <>
                {wedges.map((w) => (
                  <DirectionWedge key={w.key} x={w.x} y={w.y} angle={w.angle} unit={unit} />
                ))}
                {points.map((p) => (
                  <Pin key={p.id} point={p} unit={unit} count={byPoint.get(p.id)?.length ?? 0} selected={p.id === pointId} />
                ))}
              </>
            )}
          </ImageStage>
          <p className="mt-1 text-xs text-gray-500">赤い丸は写真のある地点（数字は枚数）、扇形は写真の向き、点線の丸は撮影予定地点です。</p>
        </div>
        <section aria-live="polite" className="flex flex-col gap-2">
          {point ? (
            <>
              <h2 className="text-lg font-bold">{point.name}</h2>
              <p className="text-xs text-gray-500">{formatPosition(calibration, point)}</p>
              {pointPhotos.length ? (
                <PhotoThumbs photos={pointPhotos} onOpen={(photo) => setPhotoId(photo.id)} />
              ) : (
                <Empty>この地点の写真はまだありません。</Empty>
              )}
            </>
          ) : (
            <PointList
              points={points.map((p) => ({ id: p.id, name: p.name, count: byPoint.get(p.id)?.length ?? 0 }))}
              onSelect={setPointId}
            />
          )}
        </section>
      </div>
      {openPhoto && (
        <PhotoDetail
          photo={openPhoto}
          data={data}
          onClose={() => setPhotoId(null)}
          onEdit={(photo) => {
            setPhotoId(null);
            onEditPhoto(photo);
          }}
        />
      )}
    </div>
  );
}

function PointList({
  points,
  onSelect,
}: {
  points: { id: string; name: string; count: number }[];
  onSelect: (id: string) => void;
}) {
  if (!points.length) return <Empty>この図面には、まだ写真も撮影予定地点もありません。</Empty>;
  return (
    <>
      <h2 className="text-sm font-bold text-gray-600">地点（押すと写真が出ます）</h2>
      <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
        {points.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onSelect(p.id)}
              className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm hover:bg-gray-50"
            >
              <span>{p.name}</span>
              <span className={p.count ? 'font-semibold text-red-700' : 'text-gray-400'}>{p.count ? `${p.count}枚` : '予定'}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
