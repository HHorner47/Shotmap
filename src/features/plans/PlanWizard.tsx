import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../shared/db';
import type { Plan } from '../../shared/types';
import { Button, Dialog, ErrorBox, TextField } from '../../shared/ui';
import { createPlan } from './api';
import { CorrectionStep } from './CorrectionStep';
import { loadSource, type Source } from './loadSource';
import { check, floorSchema, planNameSchema } from './schema';

// 新しい図面の登録: 名前と階、図面の写真 → 四隅をタップして補正 → 保存

export function PlanWizard({
  siteId,
  onCreated,
  onClose,
}: {
  siteId: string;
  onCreated: (plan: Plan) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [floor, setFloor] = useState('');
  const [source, setSource] = useState<Source | null>(null);
  const [step, setStep] = useState<'info' | 'corners'>('info');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      setSource(await loadSource(file));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const next = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const n = check(planNameSchema, name);
    if (!n.ok) return setError(n.message);
    const f = check(floorSchema, floor);
    if (!f.ok) return setError(f.message);
    if (!source) return setError('図面の写真を選んでください');
    setName(n.value);
    setFloor(f.value);
    setStep('corners');
  };

  return (
    <Dialog title="図面を追加" onClose={onClose} wide>
      {step === 'info' && (
        <form onSubmit={next} noValidate className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="図面名" placeholder="例: 配筋図" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField
              label="階"
              placeholder="例: 1F"
              hint="階で写真を探すときに使います"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
            />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-gray-700">図面の写真</legend>
            <p className="text-sm text-gray-600">紙の図面を、四隅が全部入るように撮ってください。</p>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold">
                カメラで撮る
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => void pick(e.target.files?.[0])}
                />
              </label>
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold">
                写真を選ぶ
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
              </label>
            </div>
            {busy && <p className="text-sm text-gray-500">写真を読み込んでいます…</p>}
            {source && !busy && (
              <p className="text-sm text-green-700">
                写真を読み込みました（{source.canvas.width} × {source.canvas.height} px）
              </p>
            )}
          </fieldset>
          {error && <ErrorBox message={error} />}
          <Button type="submit" variant="primary" disabled={busy} className="self-start">
            次へ（四隅を決める）
          </Button>
        </form>
      )}
      {step === 'corners' && source && (
        <CorrectionStep
          source={source.canvas}
          sourceBlob={source.blob}
          saveLabel="この図面を保存"
          onBack={() => setStep('info')}
          onSave={async (c) => {
            const plan = await createPlan({ siteId, name, floor, original: source.blob, ...c });
            onCreated(plan);
          }}
        />
      )}
    </Dialog>
  );
}
