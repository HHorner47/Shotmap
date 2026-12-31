import { useId, useState } from 'react';
import { errorMessage, type SiteData } from '../../shared/db';
import { arrowAngle, toDirectionSource } from '../../shared/geometry';
import { PHOTO_LABELS, toPhotoLabel, type Photo, type PhotoLabel } from '../../shared/types';
import {
  Button,
  Dialog,
  DirectionArrow,
  ErrorBox,
  SelectField,
  TextArea,
  TextField,
  fromLocalInput,
  toLocalInput,
  useObjectUrl,
  useSignedUrl,
} from '../../shared/ui';
import { addPhoto, deletePhoto, updatePhoto, type PhotoFields, type Place } from './api';
import { DirectionInput, type Direction } from './DirectionInput';
import { PlacePicker } from './PlacePicker';
import type { Prepared } from './prepare';
import { check, memoSchema, photographerSchema, pointNameSchema } from './schema';

// 写真1枚の情報を決めて保存する。新しい写真の追加と、保存済みの写真の編集の両方で使う

export type EditTarget = { kind: 'new'; prepared: Prepared; fromCamera: boolean } | { kind: 'existing'; photo: Photo };

export function PhotoEditor({
  siteId,
  data,
  target,
  defaultPlanId,
  defaultLabel,
  displayName,
  title,
  onSaved,
  onDeleted,
  onClose,
}: {
  siteId: string;
  data: SiteData;
  target: EditTarget;
  defaultPlanId?: string | null;
  /** 続けて追加するときの、前の写真のラベル */
  defaultLabel?: PhotoLabel | null;
  /** チームでの自分の表示名。新しい写真の撮影者の初期値 */
  displayName: string;
  title: string;
  onSaved: (photo: Photo, planId: string | null) => void;
  /** 保存済みの写真を消したとき。渡したときだけ「写真を消す」を出す */
  onDeleted?: () => void;
  onClose: () => void;
}) {
  const existing = target.kind === 'existing' ? target.photo : null;
  const existingPoint = existing?.shot_point_id ? data.points.find((p) => p.id === existing.shot_point_id) : undefined;

  const [planId, setPlanId] = useState<string | null>(
    existingPoint?.plan_id ?? (data.plans.some((p) => p.id === defaultPlanId) ? (defaultPlanId ?? null) : null) ?? data.plans[0]?.id ?? null,
  );
  const [place, setPlace] = useState<Place | null>(existingPoint ? { kind: 'point', pointId: existingPoint.id } : null);
  const [takenAt, setTakenAt] = useState(toLocalInput(existing?.taken_at ?? (target.kind === 'new' ? target.prepared.takenAt : '')));
  const [direction, setDirection] = useState<Direction>(() => {
    if (existing) return { deg: existing.direction_deg, source: toDirectionSource(existing.direction_source) };
    const exifDeg = target.kind === 'new' ? target.prepared.exif.directionDeg : undefined;
    return exifDeg !== undefined ? { deg: exifDeg, source: 'exif' } : { deg: null, source: null };
  });
  // 撮影者は、写真を追加する人の表示名を最初に入れ、別の人が撮った写真なら直す（spec.md 2章）
  const [photographer, setPhotographer] = useState(existing ? existing.photographer : displayName);
  const [label, setLabel] = useState<PhotoLabel | null>(existing ? toPhotoLabel(existing.label) : (defaultLabel ?? null));
  const [memo, setMemo] = useState(existing?.memo ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // これまでの写真の撮影者を候補に出す
  const photographerListId = useId();
  const photographerNames = [...new Set([displayName, ...data.photos.map((p) => p.photographer)])].filter(Boolean);

  const localUrl = useObjectUrl(target.kind === 'new' ? target.prepared.image : null);
  const remote = useSignedUrl('photos', existing?.image_path ?? null);
  const previewUrl = localUrl ?? remote.url;

  /** later = 場所はあとで（場所が未定） */
  const save = async (later = false) => {
    setError('');
    const taken = fromLocalInput(takenAt);
    if (!taken) return setError('撮影日時を入れてください');
    if (!later && !place) return setError('図面をタップして、撮った場所を選んでください。急ぐときは「場所はあとで」を押します');
    let finalPlace: Place | null = later ? null : place;
    if (finalPlace?.kind === 'new') {
      const n = check(pointNameSchema, finalPlace.name);
      if (!n.ok) return setError(n.message);
      finalPlace = { ...finalPlace, name: n.value };
    }
    const who = check(photographerSchema, photographer);
    if (!who.ok) return setError(who.message);
    const note = check(memoSchema, memo);
    if (!note.ok) return setError(note.message);
    if (later && existing?.shot_point_id && !window.confirm('場所を未定に戻しますか？報告書に入っていれば、報告書からも外れます。')) return;
    const fields: PhotoFields = {
      taken_at: taken,
      // 向きが空なら、向きの出どころも空（spec.md 2章）
      direction_deg: direction.deg,
      direction_source: direction.deg === null ? null : (direction.source ?? 'manual'),
      photographer: who.value,
      label,
      memo: note.value,
    };
    setBusy(true);
    try {
      const saved =
        target.kind === 'new'
          ? await addPhoto({ siteId, image: target.prepared.image, thumb: target.prepared.thumb, place: finalPlace, plans: data.plans, fields })
          : await updatePhoto(target.photo, { place: finalPlace, plans: data.plans, fields });
      onSaved(saved, later ? null : planId);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!existing || !onDeleted) return;
    if (!window.confirm('この写真を消しますか？報告書に入っていれば、報告書からも外れます。元に戻せません。')) return;
    setError('');
    setBusy(true);
    try {
      await deletePhoto(existing);
      onDeleted();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  // スマホでは「写真 → 場所と向き → 詳しい情報」の順に縦に並べ、
  // 広い画面では左に写真と詳しい情報、右に図面と向きを並べる
  return (
    <Dialog title={title} onClose={onClose} wide>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="lg:col-start-1 lg:row-start-1">
          {previewUrl ? (
            <img src={previewUrl} alt="追加する写真" className="max-h-[28dvh] w-full rounded-lg bg-gray-100 object-contain lg:max-h-[40dvh]" />
          ) : (
            <div className="flex h-32 items-center justify-center rounded-lg bg-gray-100 text-sm text-gray-500">
              {remote.error ?? '写真を読み込み中…'}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <PlacePicker
            plans={data.plans}
            points={data.points}
            photos={data.photos}
            planId={planId}
            onPlanChange={setPlanId}
            place={place}
            onPlaceChange={setPlace}
            overlay={(at, unit) =>
              direction.deg === null ? null : (
                <DirectionArrow x={at.x} y={at.y} angle={arrowAngle(direction.deg, at.plan.north_deg)} unit={unit} length={56} />
              )
            }
          />
          <DirectionInput
            value={direction}
            onChange={setDirection}
            suggestCompass={target.kind === 'new' && target.fromCamera}
          />
        </div>
        <div className="flex flex-col gap-3 lg:col-start-1 lg:row-start-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="撮影日時" type="datetime-local" value={takenAt} onChange={(e) => setTakenAt(e.target.value)} />
            <TextField
              label="撮影者"
              list={photographerListId}
              autoComplete="off"
              hint="別の人が撮った写真なら直します"
              value={photographer}
              onChange={(e) => setPhotographer(e.target.value)}
            />
            <datalist id={photographerListId}>
              {photographerNames.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <SelectField label="ラベル" value={label ?? ''} onChange={(e) => setLabel(toPhotoLabel(e.target.value))}>
            <option value="">なし</option>
            {PHOTO_LABELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </SelectField>
          <TextArea label="メモ" placeholder="例: D13 @200 かぶり厚 確認" value={memo} onChange={(e) => setMemo(e.target.value)} />
        </div>
      </div>
      {error && (
        <div className="mt-3">
          <ErrorBox message={error} />
        </div>
      )}
      <div className="sticky bottom-0 -mx-4 mt-3 flex flex-wrap gap-2 border-t border-gray-200 bg-white px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Button variant="primary" onClick={() => void save()} disabled={busy}>
          {busy ? '保存中…' : '保存'}
        </Button>
        <Button onClick={() => void save(true)} disabled={busy}>
          {target.kind === 'new' ? '場所はあとで' : existing?.shot_point_id ? '場所を未定に戻す' : '未定のまま保存'}
        </Button>
        <Button onClick={onClose} disabled={busy}>
          やめる
        </Button>
        {existing && onDeleted && (
          <Button variant="danger" className="ml-auto" onClick={() => void remove()} disabled={busy}>
            写真を消す
          </Button>
        )}
      </div>
    </Dialog>
  );
}
