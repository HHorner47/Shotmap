import { useState } from 'react';
import { errorMessage } from '../../shared/db';
import { calibrationFromColumns, checkCalibration, type Point } from '../../shared/geometry';
import type { Plan } from '../../shared/types';
import { Button, ErrorBox, ImageStage, Notice, TextField } from '../../shared/ui';
import { updatePlan } from './api';
import { check, metersToMmSchema } from './schema';

// 補正後の図面に基準点を2つ置き、それぞれの実寸（m）を入れる。
// 未設定でもピンと写真の記録は使える（AGENTS.md 7章）

type Key = 'a' | 'b';
const NAMES: Record<Key, string> = { a: '基準点1', b: '基準点2' };
const toMeters = (mm: number) => String(mm / 1000);

export function CalibrationEditor({
  plan,
  imageUrl,
  onSaved,
}: {
  plan: Plan;
  imageUrl: string | null;
  onSaved: (plan: Plan) => void;
}) {
  const current = calibrationFromColumns(plan);
  const [points, setPoints] = useState<Partial<Record<Key, Point>>>(
    current ? { a: { x: current.a.x, y: current.a.y }, b: { x: current.b.x, y: current.b.y } } : {},
  );
  const [values, setValues] = useState({
    ax: current ? toMeters(current.a.xMm) : '',
    ay: current ? toMeters(current.a.yMm) : '',
    bx: current ? toMeters(current.b.xMm) : '',
    by: current ? toMeters(current.b.yMm) : '',
  });
  const [active, setActive] = useState<Key>('a');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const save = async () => {
    setError('');
    setSaved('');
    const a = points.a;
    const b = points.b;
    if (!a || !b) return setError('図面をタップして、基準点を2つとも置いてください');
    const nums = (['ax', 'ay', 'bx', 'by'] as const).map((k) => check(metersToMmSchema, values[k]));
    const bad = nums.find((n) => !n.ok);
    if (bad && !bad.ok) return setError(bad.message);
    const [axm, aym, bxm, bym] = nums.map((n) => (n.ok ? n.value : 0));
    const calibration = {
      a: { x: a.x, y: a.y, xMm: axm, yMm: aym },
      b: { x: b.x, y: b.y, xMm: bxm, yMm: bym },
    };
    setBusy(true);
    try {
      checkCalibration(calibration);
      onSaved(await updatePlan(plan, { calibration }));
      setSaved('基準点を保存しました');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!window.confirm('基準点を消しますか？座標が表示されなくなります（ピンと写真はそのまま残ります）。')) return;
    setError('');
    setSaved('');
    setBusy(true);
    try {
      onSaved(await updatePlan(plan, { calibration: null }));
      setPoints({});
      setValues({ ax: '', ay: '', bx: '', by: '' });
      setSaved('基準点を消しました');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-600">
        通り芯の交点など、実寸がわかる2点を選びます。2点はなるべく離します。座標は「目安」として表示されます。
      </p>
      <div role="radiogroup" aria-label="置く基準点" className="flex gap-2">
        {(['a', 'b'] as const).map((k) => (
          <Button key={k} variant={active === k ? 'primary' : 'secondary'} aria-pressed={active === k} onClick={() => setActive(k)}>
            {NAMES[k]}を置く{points[k] ? '（済）' : ''}
          </Button>
        ))}
      </div>
      <ImageStage
        src={imageUrl}
        width={plan.width}
        height={plan.height}
        label={`図面「${plan.name}」`}
        onTap={(p) => {
          const next = { ...points, [active]: { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 } };
          setPoints(next);
          if (active === 'a' && !next.b) setActive('b');
        }}
      >
        {(unit) =>
          (['a', 'b'] as const).map((k, i) => {
            const p = points[k];
            if (!p) return null;
            return (
              <g key={k} pointerEvents="none">
                <circle cx={p.x} cy={p.y} r={13 * unit} fill="#1d4ed8" stroke="#fff" strokeWidth={3 * unit} />
                <text x={p.x} y={p.y + 5 * unit} textAnchor="middle" fontSize={14 * unit} fontWeight={700} fill="#fff">
                  {i + 1}
                </text>
              </g>
            );
          })
        }
      </ImageStage>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ['ax', '基準点1のX（m）'],
            ['ay', '基準点1のY（m）'],
            ['bx', '基準点2のX（m）'],
            ['by', '基準点2のY（m）'],
          ] as const
        ).map(([k, label]) => (
          <TextField
            key={k}
            label={label}
            inputMode="decimal"
            value={values[k]}
            onChange={(e) => setValues({ ...values, [k]: e.target.value })}
          />
        ))}
      </div>
      <p className="text-xs text-gray-500">右が+X、下が+Y。例: 基準点1を X 0 / Y 0、右へ7.2m離れた基準点2を X 7.2 / Y 0。</p>
      {error && <ErrorBox message={error} />}
      {saved && <Notice>{saved}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void save()} disabled={busy}>
          基準点を保存
        </Button>
        {current && (
          <Button variant="danger" onClick={() => void clear()} disabled={busy}>
            基準点を消す
          </Button>
        )}
      </div>
    </div>
  );
}
