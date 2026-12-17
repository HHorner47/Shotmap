import type { ReactNode } from 'react';
import type { SiteData } from '../../shared/db';
import { calibrationFromColumns, formatPosition } from '../../shared/geometry';
import type { Photo } from '../../shared/types';
import { Button, Dialog, formatDateTime, useSignedUrl } from '../../shared/ui';
import { PlanCrop } from './PlanCrop';

// 写真1枚を大きく見る。場所、日時などの情報と、図面の上の位置

export type PhotoInfo = { label: string; value: ReactNode };

export function PhotoDetail({
  photo,
  data,
  onEdit,
  onClose,
  actions,
}: {
  photo: Photo;
  data: SiteData;
  onEdit: (photo: Photo) => void;
  onClose: () => void;
  actions?: ReactNode;
}) {
  const image = useSignedUrl('photos', photo.image_path);
  const point = photo.shot_point_id ? data.points.find((p) => p.id === photo.shot_point_id) : undefined;
  const plan = point ? data.plans.find((p) => p.id === point.plan_id) : undefined;

  const rows: PhotoInfo[] = [
    { label: '図面', value: plan ? `${plan.floor} ${plan.name}` : '—' },
    { label: '撮影地点', value: point?.name ?? '未分類' },
    { label: '座標', value: plan && point ? formatPosition(calibrationFromColumns(plan), point) : '—' },
    { label: '撮影日時', value: formatDateTime(photo.taken_at) },
  ];

  return (
    <Dialog title={point?.name ?? '写真'} onClose={onClose} wide>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-h-48 items-center justify-center rounded-lg bg-gray-900">
          {image.url ? (
            <img src={image.url} alt={point ? `${point.name}の写真` : '写真'} className="max-h-[70dvh] w-full object-contain" />
          ) : (
            <span className="text-sm text-gray-300">{image.error ?? '写真を読み込み中…'}</span>
          )}
        </div>
        <div className="flex flex-col gap-3">
          {plan && point && <PlanCrop plan={plan} x={point.x} y={point.y} />}
          <dl className="grid grid-cols-[6em_1fr] gap-x-2 gap-y-1 text-sm">
            {rows.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-gray-500">{row.label}</dt>
                <dd className="break-words">{row.value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => onEdit(photo)}>
              編集
            </Button>
            {actions}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
