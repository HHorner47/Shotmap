import type { Point } from '../../shared/geometry';
import { Button, ImageStage } from '../../shared/ui';
import { quadFrom } from './quad';

// 図面の四隅をタップで決める。4つ置いた後は、印をドラッグして直せる

const LABELS = ['1', '2', '3', '4'];

export function CornerEditor({
  src,
  width,
  height,
  points,
  onChange,
}: {
  src: string;
  width: number;
  height: number;
  points: Point[];
  onChange: (points: Point[]) => void;
}) {
  const quad = quadFrom(points);
  const clamp = (p: Point): Point => ({ x: Math.min(width, Math.max(0, p.x)), y: Math.min(height, Math.max(0, p.y)) });

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-gray-700" role="status">
        {points.length < 4
          ? `図面の紙の四隅を、どの順でもよいのでタップしてください（${points.length} / 4）。拡大すると細かく合わせられます。`
          : quad
            ? '四隅が決まりました。ずれていたら、番号の印をドラッグして直します。'
            : '四角形になっていません。印をドラッグして直すか、やり直してください。'}
      </p>
      <ImageStage
        src={src}
        width={width}
        height={height}
        label="図面の元の写真"
        onTap={(p) => {
          if (points.length < 4) onChange([...points, clamp(p)]);
        }}
        onHandleMove={(handle, p) => {
          const i = Number(handle);
          onChange(points.map((q, j) => (j === i ? clamp(p) : q)));
        }}
      >
        {(unit) => (
          <>
            {points.length === 4 && (
              <polygon
                points={(quad ?? points).map((p) => `${p.x},${p.y}`).join(' ')}
                fill="rgba(232,37,26,0.08)"
                stroke={quad ? '#e8251a' : '#f59e0b'}
                strokeWidth={3 * unit}
                pointerEvents="none"
              />
            )}
            {points.map((p, i) => (
              <g key={i} data-handle={String(i)} style={{ cursor: 'grab' }}>
                <circle cx={p.x} cy={p.y} r={24 * unit} fill="transparent" />
                <circle cx={p.x} cy={p.y} r={13 * unit} fill="#111" fillOpacity={0.85} stroke="#fff" strokeWidth={3 * unit} />
                <text
                  x={p.x}
                  y={p.y + 5 * unit}
                  textAnchor="middle"
                  fontSize={14 * unit}
                  fontWeight={700}
                  fill="#fff"
                  pointerEvents="none"
                >
                  {LABELS[i]}
                </text>
              </g>
            ))}
          </>
        )}
      </ImageStage>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onChange(points.slice(0, -1))} disabled={points.length === 0}>
          1つ戻す
        </Button>
        <Button onClick={() => onChange([])} disabled={points.length === 0}>
          やり直す
        </Button>
      </div>
    </div>
  );
}
