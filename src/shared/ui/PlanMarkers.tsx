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
