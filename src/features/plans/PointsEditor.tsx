import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../shared/db';
import { SNAP_RADIUS_PX, calibrationFromColumns, nearestWithin, pointNameAt, type Point } from '../../shared/geometry';
import type { Plan, ShotPoint } from '../../shared/types';
import { Button, DraftMark, Empty, ErrorBox, ImageStage, Loading, Pin, TextField, pinIdOf, useAsync } from '../../shared/ui';
import { createShotPoint, deleteShotPoint, listShotPoints, updateShotPoint } from './api';
import { check, pointNameSchema } from './schema';
import { RoomEditor } from './RoomEditor';

// 撮影予定地点の登録。図面をタップして置き、名前を付ける。
// 既存の地点の近くをタップしたら、新しく作らずにその地点を選ぶ（吸着）

export function PointsEditor({ plan, imageUrl }: { plan: Plan; imageUrl: string | null }) {
  const { state, reload } = useAsync(() => listShotPoints(plan.id), plan.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rooms, setRooms] = useState(false);
  const [draft, setDraft] = useState<(Point & { name: string }) | null>(null);
  const [error, setError] = useState('');

  if (rooms) return <RoomEditor plan={plan} onClose={() => setRooms(false)} />;
  const points = state.status === 'ok' ? state.data : [];
  const selected = points.find((p) => p.id === selectedId) ?? null;

  const onTap = (p: Point, target: Element | null, unit: number) => {
    setError('');
    const hit = pinIdOf(target) ?? nearestWithin(p, points, SNAP_RADIUS_PX * unit)?.id ?? null;
    if (hit) {
      setSelectedId(hit);
      setDraft(null);
      return;
    }
    setSelectedId(null);
    const at = { x: Math.round(p.x), y: Math.round(p.y) };
    setDraft({ ...at, name: pointNameAt(calibrationFromColumns(plan), at, points.length) });
  };

  return (
    <div className="flex flex-col gap-3">
      <Button className="self-start" onClick={() => setRooms(true)}>部屋設定</Button>
      <p className="text-sm text-gray-600">
        図面をタップして、撮影予定の場所を登録します。登録した地点の近くで写真の場所を決めると、その地点に吸い付きます。
      </p>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={reload} />}
      <ImageStage src={imageUrl} width={plan.width} height={plan.height} label={`図面「${plan.name}」の撮影地点`} onTap={onTap}>
        {(unit) => (
          <>
            {points.map((p) => (
              <Pin key={p.id} point={p} unit={unit} selected={p.id === selectedId} />
            ))}
            {draft && <DraftMark x={draft.x} y={draft.y} unit={unit} />}
          </>
        )}
      </ImageStage>
      {error && <ErrorBox message={error} />}
      {draft && (
        <NewPointForm
          draft={draft}
          onChange={setDraft}
          onCancel={() => setDraft(null)}
          onSubmit={async (name) => {
            const created = await createShotPoint(plan, { name, x: draft.x, y: draft.y, planned: true });
            setDraft(null);
            setSelectedId(created.id);
            reload();
          }}
        />
      )}
      {selected && (
        <EditPointForm
          key={selected.id}
          point={selected}
          onSave={async (patch) => {
            await updateShotPoint(plan, selected, patch);
            reload();
          }}
          onDelete={async () => {
            await deleteShotPoint(selected);
            setSelectedId(null);
            reload();
          }}
          onClose={() => setSelectedId(null)}
        />
      )}
      {state.status === 'ok' && points.length === 0 && !draft && <Empty>撮影地点はまだありません</Empty>}
      {points.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="撮影地点の一覧">
          {points.map((p) => (
            <li key={p.id}>
              <Button
                variant={p.id === selectedId ? 'primary' : 'secondary'}
                onClick={() => {
                  setSelectedId(p.id);
                  setDraft(null);
                }}
              >
                {p.name}
                {!p.planned && <span className="text-xs font-normal">（予定外）</span>}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NewPointForm({
  draft,
  onChange,
  onCancel,
  onSubmit,
}: {
  draft: Point & { name: string };
  onChange: (draft: Point & { name: string }) => void;
  onCancel: () => void;
  onSubmit: (name: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const n = check(pointNameSchema, draft.name);
    if (!n.ok) return setError(n.message);
    setBusy(true);
    try {
      await onSubmit(n.value);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3">
      <TextField
        label="新しい撮影予定地点の名前"
        placeholder="例: X2-Y1 柱脚"
        value={draft.name}
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
      />
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          予定地点を追加
        </Button>
        <Button onClick={onCancel} disabled={busy}>
          やめる
        </Button>
      </div>
    </form>
  );
}

function EditPointForm({
  point,
  onSave,
  onDelete,
  onClose,
}: {
  point: ShotPoint;
  onSave: (patch: { name: string; planned: boolean }) => Promise<void>;
  onDelete: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(point.name);
  const [planned, setPlanned] = useState(point.planned);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const n = check(pointNameSchema, name);
    if (!n.ok) return setError(n.message);
    void run(() => onSave({ name: n.value, planned }));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-lg bg-gray-50 p-3">
      <TextField label="地点の名前" value={name} onChange={(e) => setName(e.target.value)} />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" checked={planned} onChange={(e) => setPlanned(e.target.checked)} />
        撮影予定（写真がなくても図面に表示する）
      </label>
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={busy}>
          保存
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={() => {
            if (window.confirm(`地点「${point.name}」を消しますか？`)) void run(onDelete);
          }}
        >
          消す
        </Button>
        <Button onClick={onClose} disabled={busy}>
          閉じる
        </Button>
      </div>
    </form>
  );
}
