import { useState, type FormEvent } from 'react';
import { downloadFile, errorMessage } from '../../shared/db';
import type { Plan } from '../../shared/types';
import { Button, Dialog, ErrorBox, Notice, TextField, useSignedUrl } from '../../shared/ui';
import { countShotPoints, deletePlan, replaceCorrection, updatePlan } from './api';
import { CalibrationEditor } from './CalibrationEditor';
import { CorrectionStep } from './CorrectionStep';
import { loadSource, type Source } from './loadSource';
import { PointsEditor } from './PointsEditor';
import { check, floorSchema, northSchema, planNameSchema, readCorners } from './schema';

// 登録済みの図面の編集: 名前・階・方位、基準点、四隅のやり直し、削除

const section = 'flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4';

export function PlanEditor({
  plan,
  onChanged,
  onDeleted,
  onClose,
}: {
  plan: Plan;
  onChanged: (plan: Plan) => void;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const image = useSignedUrl('plans', plan.image_path);
  const [redo, setRedo] = useState<Source | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const startRedo = async () => {
    setError('');
    setBusy(true);
    try {
      // 地点がある図面で四隅を変えるときは、必ず警告を出す（AGENTS.md 7章）
      const points = await countShotPoints(plan.id);
      // ピンと基準点は新しい補正に合わせて移すが、四隅の取り方しだいで絵とずれたり、端に寄ったりする
      const warning =
        points > 0
          ? `この図面には撮影地点が${points}か所あります。四隅を変えると、ピンと基準点の位置を新しい補正に合わせて移します。図面の外に出たピンは端に寄せます。保存した後に位置を確かめてください。続けますか？`
          : '四隅をやり直すと、基準点の位置を新しい補正に合わせて移します。保存した後に位置を確かめてください。続けますか？';
      if (!window.confirm(warning)) return;
      setRedo(await loadSource(await downloadFile('plans', plan.original_image_path)));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`図面「${plan.name}」を消しますか？写真がある図面は消せません。`)) return;
    setError('');
    setBusy(true);
    try {
      await deletePlan(plan);
      onDeleted();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  if (redo) {
    return (
      <Dialog title={`四隅をやり直す: ${plan.name}`} onClose={() => setRedo(null)} wide>
        <CorrectionStep
          source={redo.canvas}
          sourceBlob={redo.blob}
          initialCorners={readCorners(plan.corners) ?? undefined}
          saveLabel="補正をやり直して保存"
          onBack={() => setRedo(null)}
          onSave={async (c) => {
            onChanged(await replaceCorrection(plan, c));
            setRedo(null);
          }}
        />
      </Dialog>
    );
  }

  return (
    <Dialog title={`図面: ${plan.name}（${plan.floor}）`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <InfoForm key={plan.id} plan={plan} onSaved={onChanged} />
        <section className={section}>
          <h3 className="font-bold">撮影予定地点</h3>
          {image.error && <ErrorBox message={image.error} />}
          <PointsEditor key={plan.image_path} plan={plan} imageUrl={image.url} />
        </section>
        <section className={section}>
          <h3 className="font-bold">基準点</h3>
          {image.error && <ErrorBox message={image.error} />}
          <CalibrationEditor key={plan.image_path} plan={plan} imageUrl={image.url} onSaved={onChanged} />
        </section>
        <section className={section}>
          <h3 className="font-bold">ゆがみ補正</h3>
          <p className="text-sm text-gray-600">四隅の位置がずれていたときに、元の写真からやり直します。</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void startRedo()} disabled={busy}>
              四隅をやり直す
            </Button>
            <Button variant="danger" onClick={() => void remove()} disabled={busy}>
              図面を消す
            </Button>
          </div>
          {error && <ErrorBox message={error} />}
        </section>
      </div>
    </Dialog>
  );
}

function InfoForm({ plan, onSaved }: { plan: Plan; onSaved: (plan: Plan) => void }) {
  const [name, setName] = useState(plan.name);
  const [floor, setFloor] = useState(plan.floor);
  const [north, setNorth] = useState(String(plan.north_deg));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaved(false);
    const n = check(planNameSchema, name);
    if (!n.ok) return setError(n.message);
    const f = check(floorSchema, floor);
    if (!f.ok) return setError(f.message);
    const d = check(northSchema, north);
    if (!d.ok) return setError(d.message);
    setBusy(true);
    try {
      onSaved(await updatePlan(plan, { name: n.value, floor: f.value, north_deg: d.value }));
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={section}>
      <h3 className="font-bold">名前と方位</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="図面名" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="階" value={floor} onChange={(e) => setFloor(e.target.value)} />
        <TextField
          label="図面の上の方位（度）"
          inputMode="decimal"
          hint="北=0、東=90。図面の上が東なら90"
          value={north}
          onChange={(e) => setNorth(e.target.value)}
        />
      </div>
      {error && <ErrorBox message={error} />}
      {saved && <Notice>保存しました</Notice>}
      <Button type="submit" disabled={busy} className="self-start">
        保存
      </Button>
    </form>
  );
}
