import type { ShotPoint } from '../types';

// 図面の上の印。ImageStage の中（画像のpxの座標）で使う。unit は画面の1pxが画像の何pxか

/**
 * 撮影地点のピン。写真があれば赤く塗って枚数を出し、予定地点だけなら白に赤の点線にする。
 * data-pt を付けるので、タップした要素から地点がわかる
 */
export function Pin({
  point,
  unit,
  count = 0,
  selected = false,
  showName = false,
}: {
  point: Pick<ShotPoint, 'id' | 'x' | 'y' | 'name' | 'planned'>;
  unit: number;
  count?: number;
  selected?: boolean;
  showName?: boolean;
}) {
  const filled = count > 0;
  return (
    <g data-pt={point.id} style={{ cursor: 'pointer' }}>
      <title>{point.name}</title>
      <circle cx={point.x} cy={point.y} r={22 * unit} fill="transparent" />
      <circle
        cx={point.x}
        cy={point.y}
        r={(selected ? 14 : 11) * unit}
        fill={filled ? '#e8251a' : '#fff'}
        stroke={filled ? '#fff' : '#e8251a'}
        strokeWidth={3 * unit}
        strokeDasharray={filled || !point.planned ? undefined : `${4 * unit} ${3 * unit}`}
      />
      {filled && (
        <text
          x={point.x}
          y={point.y + 4.5 * unit}
          textAnchor="middle"
          fontSize={12 * unit}
          fontWeight={700}
          fill="#fff"
          pointerEvents="none"
        >
          {count}
        </text>
      )}
      {selected && (
        <circle cx={point.x} cy={point.y} r={20 * unit} fill="none" stroke="#111" strokeWidth={2.5 * unit} pointerEvents="none" />
      )}
      {(showName || selected) && (
        <text
          x={point.x}
          y={point.y - 18 * unit}
          textAnchor="middle"
          fontSize={12 * unit}
          fontWeight={700}
          fill="#111"
          stroke="#fff"
          strokeWidth={3 * unit}
          paintOrder="stroke"
          pointerEvents="none"
        >
          {point.name}
        </text>
      )}
    </g>
  );
}

/** これから置く位置の印 */
export function DraftMark({ x, y, unit }: { x: number; y: number; unit: number }) {
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={12 * unit} fill="#111" fillOpacity={0.85} stroke="#fff" strokeWidth={3 * unit} />
      <circle cx={x} cy={y} r={3 * unit} fill="#fff" />
    </g>
  );
}

/** 向きの矢印。angle は図面の上を0とした角度（arrowAngle で出す） */
export function DirectionArrow({
  x,
  y,
  angle,
  unit,
  length = 48,
  color = '#111',
}: {
  x: number;
  y: number;
  angle: number;
  unit: number;
  length?: number;
  color?: string;
}) {
  const a = ((angle - 90) * Math.PI) / 180;
  const r = length * unit;
  const ex = x + r * Math.cos(a);
  const ey = y + r * Math.sin(a);
  const h = r * 0.35;
  const d = `M${x} ${y}L${ex} ${ey}M${ex} ${ey}L${ex + h * Math.cos(a + 2.6)} ${ey + h * Math.sin(a + 2.6)}M${ex} ${ey}L${ex + h * Math.cos(a - 2.6)} ${ey + h * Math.sin(a - 2.6)}`;
  return <path d={d} stroke={color} strokeWidth={5 * unit} fill="none" strokeLinecap="round" pointerEvents="none" />;
}

/** 地点のまわりの扇形。その向きの写真があることを示す */
export function DirectionWedge({ x, y, angle, unit }: { x: number; y: number; angle: number; unit: number }) {
  const r = 34 * unit;
  const a1 = ((angle - 22 - 90) * Math.PI) / 180;
  const a2 = ((angle + 22 - 90) * Math.PI) / 180;
  const d = `M${x} ${y}L${x + r * Math.cos(a1)} ${y + r * Math.sin(a1)}A${r} ${r} 0 0 1 ${x + r * Math.cos(a2)} ${y + r * Math.sin(a2)}Z`;
  return <path d={d} fill="#e8251a" fillOpacity={0.28} pointerEvents="none" />;
}
