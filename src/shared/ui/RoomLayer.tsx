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

export function RoomLayer({ rooms, unit, selected, counts }: {
  rooms: PlanRoom[];
  unit: number;
  selected?: string;
  counts?: Map<string, number>;
}) {
  return rooms.map(room => {
    const { cx, cy } = bounds(room.vertices);
    const active = selected === room.id;
    const color = active ? '#b91c1c' : '#0369a1';
    const name = room.name.length > 12 ? room.name.slice(0, 11) + '…' : room.name;
    return (
      <g key={room.id} data-room={room.id} className="cursor-pointer">
        <polygon points={svgPoints(room.vertices)} fill={color} fillOpacity={active ? 0.2 : 0.1}
          stroke={color} strokeWidth={(active ? 3 : 2) * unit} />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fill={color}
          stroke="white" strokeWidth={4 * unit} paintOrder="stroke" fontWeight="bold" fontSize={14 * unit}>
          {name}{counts && ' ' + (counts.get(room.id) ?? 0) + '枚'}
        </text>
      </g>
    );
  });
}
