import type { ReactNode } from 'react';
import { SNAP_RADIUS_PX, calibrationFromColumns, formatPosition, nearestWithin, pointNameAt } from '../../shared/geometry';
import type { Photo, Plan, ShotPoint } from '../../shared/types';
import { Button, DraftMark, Empty, ErrorBox, ImageStage, Pin, TextField, pinIdOf, useSignedUrl } from '../../shared/ui';
import type { Place } from './api';

// 図面をタップして、写真の場所を決める。撮影予定地点などの近くなら、その地点に吸い付く

export function PlacePicker({
  plans,
  points,
  photos,
  planId,
  onPlanChange,
  place,
  onPlaceChange,
  overlay,
}: {
  plans: Plan[];
  points: ShotPoint[];
  photos: Photo[];
  planId: string | null;
  onPlanChange: (planId: string) => void;
  place: Place | null;
  onPlaceChange: (place: Place | null) => void;
  /** 場所の印の上に重ねるもの（向きの矢印など） */
  overlay?: (at: { x: number; y: number; plan: Plan }, unit: number) => ReactNode;
}) {
  const plan = plans.find((p) => p.id === planId) ?? null;
  const image = useSignedUrl('plans', plan?.image_path ?? null);

  if (plans.length === 0) {
    return <Empty>この現場にはまだ図面がありません。「場所はあとで」で保存すると、図面を追加した後に場所を決められます。</Empty>;
  }

  const planPoints = points.filter((p) => p.plan_id === planId);
  const counts = new Map<string, number>();
  for (const photo of photos) {
    if (photo.shot_point_id) counts.set(photo.shot_point_id, (counts.get(photo.shot_point_id) ?? 0) + 1);
  }
  const visible = planPoints.filter((p) => p.planned || counts.has(p.id) || (place?.kind === 'point' && place.pointId === p.id));
  const chosenPoint = place?.kind === 'point' ? points.find((p) => p.id === place.pointId) ?? null : null;
  const chosenPlan = chosenPoint ? plans.find((p) => p.id === chosenPoint.plan_id) ?? null : null;
  const calibration = plan ? calibrationFromColumns(plan) : null;
  // いま表示している図面の上にある、写真の場所
  const atOnPlan =
    place?.kind === 'new' ? (place.planId === planId ? place : null) : chosenPoint?.plan_id === planId ? chosenPoint : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="図面">
        {plans.map((p) => (
          <Button
            key={p.id}
            variant={p.id === planId ? 'primary' : 'secondary'}
            aria-pressed={p.id === planId}
            onClick={() => onPlanChange(p.id)}
          >
            {p.floor} {p.name}
          </Button>
        ))}
      </div>
      {plan && (
        <>
          {image.error && <ErrorBox message={image.error} />}
          <ImageStage
            src={image.url}
            width={plan.width}
            height={plan.height}
            label={`図面「${plan.name}」。タップして写真の場所を決めます`}
            onTap={(p, target, unit) => {
              const hit = pinIdOf(target) ?? nearestWithin(p, visible, SNAP_RADIUS_PX * unit)?.id ?? null;
              if (hit) return onPlaceChange({ kind: 'point', pointId: hit });
              const x = Math.round(p.x);
              const y = Math.round(p.y);
              const name = place?.kind === 'new' && place.planId === plan.id ? place.name : pointNameAt(calibration, { x, y }, planPoints.length);
              onPlaceChange({ kind: 'new', planId: plan.id, x, y, name });
            }}
          >
            {(unit) => (
              <>
                {visible.map((p) => (
                  <Pin key={p.id} point={p} unit={unit} count={counts.get(p.id) ?? 0} selected={chosenPoint?.id === p.id} />
                ))}
                {place?.kind === 'new' && place.planId === plan.id && <DraftMark x={place.x} y={place.y} unit={unit} />}
                {atOnPlan && overlay?.({ x: atOnPlan.x, y: atOnPlan.y, plan }, unit)}
              </>
            )}
          </ImageStage>
        </>
      )}
      <div role="status" className="text-sm">
        {!place && <p className="text-gray-600">図面をタップして、撮った場所を選んでください。</p>}
        {chosenPoint && (
          <p>
            場所: <b>{chosenPoint.name}</b>
            <span className="ml-2 text-xs text-gray-500">
              {formatPosition(chosenPlan ? calibrationFromColumns(chosenPlan) : null, chosenPoint)}
            </span>
          </p>
        )}
      </div>
      {place?.kind === 'new' && (
        <TextField
          label="新しい地点の名前"
          hint={formatPosition(calibration, place)}
          value={place.name}
          onChange={(e) => onPlaceChange({ ...place, name: e.target.value })}
        />
      )}
    </div>
  );
}

