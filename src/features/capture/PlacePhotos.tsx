import { useState } from 'react';
import type { SiteData } from '../../shared/db';
import { PhotoEditor } from './PhotoEditor';

// 「場所はあとで」で保存した写真に、続けて場所を決めていく。1枚決めたら次の写真を開き、なくなったら閉じる

export function PlacePhotos({
  siteId,
  data,
  displayName,
  onSaved,
  onClose,
}: {
  siteId: string;
  data: SiteData;
  displayName: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  // 始めたときの順番で進む。未定のまま保存した写真に戻らないようにする
  const [queue, setQueue] = useState(() => data.photos.filter((p) => !p.shot_point_id));
  const [lastPlanId, setLastPlanId] = useState<string | null>(null);
  const [current, ...rest] = queue;
  if (!current) return null;

  const next = () => {
    onSaved();
    if (rest.length) setQueue(rest);
    else onClose();
  };

  return (
    <PhotoEditor
      key={current.id}
      siteId={siteId}
      data={data}
      target={{ kind: 'existing', photo: current }}
      defaultPlanId={lastPlanId}
      displayName={displayName}
      title={rest.length ? `写真の場所を決める（あと${rest.length}枚）` : '写真の場所を決める'}
      onClose={onClose}
      onSaved={(_photo, planId) => {
        if (planId) setLastPlanId(planId);
        next();
      }}
      onDeleted={next}
    />
  );
}
