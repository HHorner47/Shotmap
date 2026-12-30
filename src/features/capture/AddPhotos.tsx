import { useRef, useState } from 'react';
import { errorMessage, type SiteData } from '../../shared/db';
import { toPhotoLabel, type PhotoLabel } from '../../shared/types';
import { Button, ErrorBox, Notice } from '../../shared/ui';
import { PhotoEditor } from './PhotoEditor';
import { preparePhoto, type Prepared } from './prepare';

// 現場の画面の下にいつも出す「撮る」と「写真を選ぶ」。このアプリのカメラで撮るか、端末に保存済みの写真を選ぶ（AGENTS.md 2章）。
// 複数選んだときは、1枚ずつ場所を決めていく

const pickButton =
  'relative flex min-h-12 cursor-pointer items-center justify-center rounded-lg px-3 text-base font-bold whitespace-nowrap focus-within:ring-2 focus-within:ring-red-300';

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
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-xl flex-col gap-2">
        {busy && <p role="status" className="text-sm text-gray-600">写真を読み込んでいます…</p>}
        {error && <ErrorBox message={error} />}
        {done && (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Notice>
                {done.count}枚を保存しました。
                {unsortedCount > 0 && `そのうち${unsortedCount}枚は場所が未定です。写真の一覧の一番上から、後で決められます。`}
              </Notice>
            </div>
            <Button variant="ghost" className="shrink-0 px-2" onClick={() => setDone(null)}>
              閉じる
            </Button>
          </div>
        )}
        <div className="flex gap-2">
          <label className={`flex-[2] bg-red-600 text-white hover:bg-red-700 ${pickButton}`}>
            {done?.fromCamera ? '続けて撮る' : '撮る'}
            <input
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
          <label className={`flex-1 border border-gray-300 bg-white hover:bg-gray-50 ${pickButton}`}>
            写真を選ぶ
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
      </div>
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
