import { useEffect, useState } from 'react';
import { errorMessage } from '../../shared/db';
import { correctedSize, type Paper, type Point, type Quad } from '../../shared/geometry';
import { canvasToJpeg, nextFrame, warpCanvas } from '../../shared/media';
import { Button, ErrorBox, SelectField, TextField } from '../../shared/ui';
import { CornerEditor } from './CornerEditor';
import { quadFrom } from './quad';

// 四隅を決めて、真上から見た形に補正する。新しい図面の登録と、補正のやり直しの両方で使う

export type Correction = { corrected: Blob; width: number; height: number; corners: Quad };

type PaperKind = Paper['kind'];

const paperOptions: [PaperKind, string][] = [
  ['a-landscape', 'A判・横（A3横など）'],
  ['a-portrait', 'A判・縦'],
  ['from-photo', '写真の形から推定する'],
  ['custom', '横と縦の比率を入れる'],
];

function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => {
      URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [blob]);
  return url;
}

export function CorrectionStep({
  source,
  sourceBlob,
  initialCorners,
  saveLabel,
  onSave,
  onBack,
}: {
  /** 元の写真（縮小済み） */
  source: HTMLCanvasElement;
  sourceBlob: Blob;
  initialCorners?: Quad;
  saveLabel: string;
  onSave: (correction: Correction) => Promise<void>;
  onBack: () => void;
}) {
  const sourceUrl = useObjectUrl(sourceBlob);
  const [points, setPoints] = useState<Point[]>(initialCorners ?? []);
  const [paper, setPaper] = useState<PaperKind>('a-landscape');
  const [ratio, setRatio] = useState({ width: '297', height: '210' });
  const [result, setResult] = useState<Correction | null>(null);
  const resultUrl = useObjectUrl(result?.corrected ?? null);
  const [busy, setBusy] = useState<'' | 'warp' | 'save'>('');
  const [error, setError] = useState('');

  const quad = quadFrom(points);

  const run = async () => {
    if (!quad) return;
    setError('');
    setBusy('warp');
    try {
      await nextFrame();
      const p: Paper =
        paper === 'custom' ? { kind: 'custom', width: Number(ratio.width), height: Number(ratio.height) } : { kind: paper };
      const size = correctedSize(quad, p);
      const canvas = warpCanvas(source, quad, size.width, size.height);
      const corrected = await canvasToJpeg(canvas, 0.9);
      setResult({ corrected, width: size.width, height: size.height, corners: quad });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  const save = async () => {
    if (!result) return;
    setError('');
    setBusy('save');
    try {
      await onSave(result);
    } catch (e) {
      setError(errorMessage(e));
      setBusy('');
    }
  };

  if (result) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-gray-700">
          補正後の図面です（{result.width} × {result.height} px）。文字が読めるか確かめてください。
        </p>
        {resultUrl && (
          <img src={resultUrl} alt="補正後の図面" className="max-h-[70dvh] w-full rounded-lg border object-contain" />
        )}
        {error && <ErrorBox message={error} />}
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void save()} disabled={busy !== ''}>
            {busy === 'save' ? '保存中…' : saveLabel}
          </Button>
          <Button onClick={() => setResult(null)} disabled={busy !== ''}>
            四隅を直す
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {sourceUrl && (
        <CornerEditor src={sourceUrl} width={source.width} height={source.height} points={points} onChange={setPoints} />
      )}
      <SelectField
        label="用紙の縦横比"
        value={paper}
        onChange={(e) => setPaper(paperOptions.find(([value]) => value === e.target.value)?.[0] ?? 'a-landscape')}
      >
        {paperOptions.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      {paper === 'custom' && (
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="横"
            inputMode="decimal"
            value={ratio.width}
            onChange={(e) => setRatio({ ...ratio, width: e.target.value })}
          />
          <TextField
            label="縦"
            inputMode="decimal"
            value={ratio.height}
            onChange={(e) => setRatio({ ...ratio, height: e.target.value })}
          />
        </div>
      )}
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void run()} disabled={!quad || busy !== ''}>
          {busy === 'warp' ? '補正中…' : 'ゆがみを補正する'}
        </Button>
        <Button onClick={onBack} disabled={busy !== ''}>
          もどる
        </Button>
      </div>
    </div>
  );
}
