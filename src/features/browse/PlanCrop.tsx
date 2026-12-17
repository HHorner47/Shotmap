import type { ReactNode } from 'react';
import type { Plan } from '../../shared/types';
import { useSignedUrl } from '../../shared/ui';

// 図面の一部を切り出して、写真の場所に印を付ける

export function PlanCrop({
  plan,
  x,
  y,
  children,
}: {
  plan: Plan;
  x: number;
  y: number;
  /** 印の上に重ねるもの（向きの矢印など）。k は印の大きさの目安 */
  children?: (k: number) => ReactNode;
}) {
  const image = useSignedUrl('plans', plan.image_path);
  const w = plan.width * 0.42;
  const h = w * 0.75;
  const x0 = Math.max(0, Math.min(plan.width - w, x - w / 2));
  const y0 = Math.max(0, Math.min(plan.height - h, y - h / 2));
  const k = w / 400;
  return (
    <svg
      viewBox={`${x0} ${y0} ${w} ${h}`}
      role="img"
      aria-label={`図面「${plan.name}」の撮影場所`}
      className="block aspect-[4/3] w-full rounded-lg border border-gray-200 bg-white"
    >
      {image.url && <image href={image.url} width={plan.width} height={plan.height} preserveAspectRatio="none" />}
      <circle cx={x} cy={y} r={9 * k} fill="#e8251a" stroke="#fff" strokeWidth={3 * k} />
      {children?.(k)}
    </svg>
  );
}
