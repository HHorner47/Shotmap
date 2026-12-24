import type { PlanRoom } from '../db/rooms';
import type { Point } from '../geometry';
import { MAX_ZOOM, normalize } from './zoom';

function bounds(vertices: Point[]) {
  const xs = vertices.map(p => p.x);
  const ys = vertices.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  return { cx: (left + right) / 2, cy: (top + bottom) / 2, w: right - left, h: bottom - top };
}

export function roomZoom(room: PlanRoom, width: number, height: number) {
  const { cx, cy, w, h } = bounds(room.vertices);
  const s = Math.max(1, Math.min(MAX_ZOOM, width / (w * 1.25), height / (h * 1.25)));
  return normalize({ cx, cy, s }, width, height);
}

export function roomIdOf(target: Element | null) {
  return target?.closest('[data-room]')?.getAttribute('data-room');
}

export function svgPoints(vertices: Point[]) {
  return vertices.map(p => p.x + ',' + p.y).join(' ');
}

// 水平線と辺の交点を対にする。L字のくぼみをまたぐ区間は使わない。
function spans(vertices: Point[], y: number) {
  const xs: number[] = [];
  vertices.forEach((a, i) => {
    const b = vertices[(i + 1) % vertices.length];
    if ((a.y > y) !== (b.y > y)) xs.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y));
  });
  xs.sort((a, b) => a - b);
  const result = [];
  for (let i = 1; i < xs.length; i += 2) result.push({ left: xs[i - 1], right: xs[i] });
  return result;
}

function RoomBadges({ room, unit, count, showNames }: {
  room: PlanRoom; unit: number; count?: number; showNames: boolean;
}) {
  const { cx, cy, w, h } = bounds(room.vertices);
  const top = cy - h / 2;
  const right = cx + w / 2;
  const badge = count === undefined ? '' : count + '枚';
  // 枚数は画面上で18px、狭い場所でも16px。部屋名は従来の12px。
  const badgeWidth = badge ? 36 + String(count).length * 12 : 0;
  const margin = Math.min((badge ? 21 : 14) * unit, h * 0.45);
  const rows = [];
  // ラベルの上下と中央で共通する幅を使う。拡大時も文字の画面上のサイズは一定。
  for (let i = 0; i <= 12; i++) {
    const y = top + margin + (h - 2 * margin) * i / 12;
    let ranges = spans(room.vertices, y);
    for (const edge of [y - margin * 0.8, y + margin * 0.8]) {
      const bands = spans(room.vertices, edge);
      ranges = ranges.flatMap(a => bands.map(b => ({
        left: Math.max(a.left, b.left), right: Math.min(a.right, b.right),
      })).filter(r => r.right > r.left));
    }
    for (const range of ranges) {
      const distance = (y - top + right - range.right) / unit;
      rows.push({ ...range, y, distance });
    }
  }
  const chars = Array.from(room.name);
  const labels = [];
  let used: { x: number; y: number; width: number } | undefined;
  for (const isCount of [true, false]) {
    if (isCount ? !badge : !showNames) continue;
    const height = isCount ? 30 : 20;
    const inset = isCount ? 6 : 4;
    const wanted = isCount ? badgeWidth : 12 + Math.min(chars.length, 12) * 13;
    const options = rows.map(row => {
      const limit = used && Math.abs(row.y - used.y) < 29 * unit
        ? Math.min(row.right, used.x - used.width / 2) : row.right;
      const space = (limit - row.left) / unit - 2 * inset;
      return { ...row, limit, space, score: row.distance + Math.max(0, wanted - space) * 10 };
    });
    const best = options.sort((a, b) => a.score - b.score)[0];
    const space = best?.space ?? w / unit;
    const length = Math.max(1, Math.min(12, Math.floor((space - 12) / 13)));
    const name = chars.length <= length ? room.name : chars.slice(0, Math.max(1, length - 1)).join('') + '…';
    const text = isCount ? badge : name;
    const width = isCount ? badgeWidth : 12 + Array.from(text).length * 13;
    const scale = Math.max(isCount ? 16 / 18 : 0.75, Math.min(1, space / width, h / ((height + inset) * unit)));
    const size = scale * unit;
    const stackBelow = !isCount && space < width * scale ? used : undefined;
    const anchor = stackBelow ? stackBelow.x : best && space >= width * scale
      ? best.limit - inset * unit - width * size / 2
      : best ? (best.left + best.limit) / 2 : cx;
    // 細い区間でも、幅が足りる限りバッジを部屋の外接矩形内に収める。
    const half = width * size / 2 + 2 * unit;
    const x = isCount ? Math.max(half, Math.min(right - half, Math.max(right - w + half, anchor))) : anchor;
    const y = stackBelow ? stackBelow.y + 29 * unit : best?.y ?? cy;
    if (isCount) used = { x, y, width: width * size };
    labels.push(
      <g key={isCount ? 'count' : 'name'} transform={`translate(${x} ${y}) scale(${size})`}>
        <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={isCount ? 15 : 5}
          fill="white" stroke={isCount ? '#7dd3fc' : '#cbd5e1'} />
        <text textAnchor="middle" dy="0.35em" fill={isCount ? '#075985' : '#1f2937'}
          fontWeight="bold" fontSize={isCount ? 18 : 12}>{text}</text>
      </g>,
    );
  }
  return <g pointerEvents="none">{labels}</g>;
}

export function RoomLayer({ rooms, unit, selected, counts, showNames = true }: {
  rooms: PlanRoom[];
  unit: number;
  selected?: string;
  counts?: Map<string, number>;
  showNames?: boolean;
}) {
  return rooms.map(room => {
    const active = selected === room.id;
    const color = active ? '#b91c1c' : '#0369a1';
    return (
      <g key={room.id} data-room={room.id} className="cursor-pointer">
        <polygon points={svgPoints(room.vertices)} fill={color} fillOpacity={active ? 0.2 : 0.1}
          stroke={color} strokeWidth={(active ? 3 : 2) * unit} />
        <RoomBadges room={room} unit={unit} count={counts && (counts.get(room.id) ?? 0)} showNames={showNames} />
      </g>
    );
  });
}
