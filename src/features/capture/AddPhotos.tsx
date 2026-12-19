import { useRef, useState } from 'react';
import { errorMessage, type SiteData } from '../../shared/db';
import { toPhotoLabel, type PhotoLabel } from '../../shared/types';
import { Button, ErrorBox, Notice } from '../../shared/ui';
import { PhotoEditor } from './PhotoEditor';
import { preparePhoto, type Prepared } from './prepare';

// 「写真を追加」の画面。このアプリのカメラで撮るか、端末に保存済みの写真を選ぶ（AGENTS.md 2章）。
// 複数選んだときは、1枚ずつ場所を決めていく

export function AddPhotos({
  siteId,
  data,
  displayName,
  onSaved,
}: {
  siteId: string;
  data: SiteData;
  displayName: string;
  onSaved: () => void;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const [queue, setQueue] = useState<File[]>([]);
  const [current, setCurrent] = useState<{ prepared: Prepared; fromCamera: boolean; seq: number } | null>(null);
  const seq = useRef(0);
  const [savedCount, setSavedCount] = useState(0);
  const [lastPlanId, setLastPlanId] = useState<string | null>(null);
  const [lastLabel, setLastLabel] = useState<PhotoLabel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ count: number; fromCamera: boolean } | null>(null);
  const [unsortedCount, setUnsortedCount] = useState(0);

  /** 次の写真を開く。読めない写真は飛ばして、残りを続ける */
  const openNext = async (files: File[], fromCamera: boolean, savedSoFar: number) => {
    setBusy(true);
    setError('');
    const failed: string[] = [];
    let rest = files;
    while (rest.length) {
      const [file, ...others] = rest;
      rest = others;
      try {
        const prepared = await preparePhoto(file);
        seq.current += 1;
        setQueue(rest);
        setCurrent({ prepared, fromCamera, seq: seq.current });
        if (failed.length) setError(`読み込めなかった写真を飛ばしました: ${failed.join('、')}`);
        setBusy(false);
        return;
      } catch (e) {
        failed.push(`${file.name}（${errorMessage(e)}）`);
      }
    }
    setQueue([]);
    setCurrent(null);
    setBusy(false);
    if (failed.length) setError(`読み込めなかった写真: ${failed.join('、')}`);
    if (savedSoFar > 0) setDone({ count: savedSoFar, fromCamera });
  };

  const pick = (list: FileList | null, fromCamera: boolean) => {
    const files = list ? [...list] : [];
    if (!files.length) return;
    setDone(null);
    setSavedCount(0);
    setUnsortedCount(0);
    void openNext(files, fromCamera, 0);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-xl font-bold">写真を追加</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl bg-red-600 p-4 text-white hover:bg-red-700">
          <span className="text-lg font-bold">カメラで撮る</span>
          <span className="text-xs opacity-90">撮った後に、図面で場所を選びます</span>
          <input
            ref={camera}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files, true);
              e.target.value = '';
            }}
          />
        </label>
        <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-gray-300 bg-white p-4 hover:bg-gray-50">
          <span className="text-lg font-bold">撮影済みの写真を選ぶ</span>
          <span className="text-xs text-gray-600">何枚でも選べます。1枚ずつ場所を決めます</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files, false);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {busy && <p role="status" className="text-sm text-gray-600">写真を読み込んでいます…</p>}
      {error && <ErrorBox message={error} />}
      {done && (
        <div className="flex flex-col gap-2">
          <Notice>
            {done.count}枚を保存しました。
            {unsortedCount > 0 && `そのうち${unsortedCount}枚は未分類です。「未分類」で後から場所を決めます。`}
          </Notice>
          {done.fromCamera && (
            <Button variant="primary" className="self-start" onClick={() => camera.current?.click()}>
              続けて撮る
            </Button>
          )}
        </div>
      )}
      {current && (
        <PhotoEditor
          key={current.seq}
          siteId={siteId}
          data={data}
          target={{ kind: 'new', prepared: current.prepared, fromCamera: current.fromCamera }}
          defaultPlanId={lastPlanId}
          defaultLabel={lastLabel}
          displayName={displayName}
          title={queue.length ? `写真の場所を決める（あと${queue.length}枚）` : '写真の場所を決める'}
          onClose={() => {
            setCurrent(null);
            setQueue([]);
            if (savedCount > 0) setDone({ count: savedCount, fromCamera: current.fromCamera });
          }}
          onSaved={(photo, planId) => {
            if (planId) setLastPlanId(planId);
            setLastLabel(toPhotoLabel(photo.label));
            if (!photo.shot_point_id) setUnsortedCount((n) => n + 1);
            setSavedCount(savedCount + 1);
            onSaved();
            void openNext(queue, current.fromCamera, savedCount + 1);
          }}
        />
      )}
    </div>
  );
}
