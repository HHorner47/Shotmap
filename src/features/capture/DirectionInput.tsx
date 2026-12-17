import { useState } from 'react';
import {
  DIRECTION_SOURCE_NAMES,
  directionLabel,
  directionName,
  normalizeDeg,
  type DirectionSource,
} from '../../shared/geometry';
import { Button } from '../../shared/ui';
import { useCompass } from './useCompass';

// 向きの入力。写真の方位情報 → 撮影直後のコンパス → 手動、の順（AGENTS.md 2章）。
// 自動で入った向きも、必ず手で直せる

export type Direction = { deg: number | null; source: DirectionSource | null };

const EIGHT = [0, 45, 90, 135, 180, 225, 270, 315];

export function DirectionInput({
  value,
  onChange,
  suggestCompass,
}: {
  value: Direction;
  onChange: (value: Direction) => void;
  /** カメラで撮った直後なら、コンパスを勧める */
  suggestCompass: boolean;
}) {
  const compass = useCompass();
  const [sampling, setSampling] = useState(false);
  const [showCompass, setShowCompass] = useState(suggestCompass && value.deg === null);

  const applyHeading = async () => {
    setSampling(true);
    const deg = await compass.sample();
    setSampling(false);
    if (deg !== null) onChange({ deg: Math.round(deg), source: 'compass' });
  };

  return (
    <fieldset className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3">
      <legend className="px-1 text-sm font-semibold text-gray-700">向き</legend>
      <p className="flex flex-wrap items-center gap-2" role="status">
        <span className="text-lg font-bold">{directionLabel(value.deg)}</span>
        {value.source && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">{DIRECTION_SOURCE_NAMES[value.source]}</span>}
      </p>

      {showCompass ? (
        <div className="flex flex-col gap-2 rounded-lg bg-gray-50 p-2 text-sm">
          {compass.state === 'off' && (
            <>
              <p>撮ったときと同じ向きにスマホを構えて、コンパスで向きを入れます。</p>
              <Button onClick={() => void compass.start()}>コンパスを使う</Button>
            </>
          )}
          {compass.state === 'waiting' && <p>コンパスを準備しています…</p>}
          {compass.state === 'on' && (
            <>
              <p>
                いまの向き: <b>{directionLabel(compass.heading)}</b>
              </p>
              <Button variant="primary" onClick={() => void applyHeading()} disabled={sampling || compass.heading === null}>
                {sampling ? '読み取り中…' : 'この向きを使う'}
              </Button>
            </>
          )}
          {compass.state === 'denied' && <p>コンパスの使用が許可されませんでした。下のボタンで向きを選んでください。</p>}
          {compass.state === 'unavailable' && (
            <p>この端末や開き方ではコンパスが使えません（HTTPSで開く必要があります）。下のボタンで向きを選んでください。</p>
          )}
          <p className="text-xs text-gray-500">鉄筋や鉄骨の近くではずれます。図面の矢印を見て、違っていたら手で直してください。</p>
        </div>
      ) : (
        <Button variant="ghost" className="self-start" onClick={() => setShowCompass(true)}>
          コンパスで入れる
        </Button>
      )}

      <div className="grid grid-cols-4 gap-1" role="group" aria-label="8方位から選ぶ">
        {EIGHT.map((deg) => (
          <Button
            key={deg}
            variant={value.deg !== null && directionName(value.deg) === directionName(deg) ? 'primary' : 'secondary'}
            className="px-1"
            onClick={() => onChange({ deg, source: 'manual' })}
          >
            {directionName(deg)}
          </Button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <span className="shrink-0">細かく</span>
        <input
          type="range"
          min={0}
          max={359}
          step={1}
          value={value.deg ?? 0}
          onChange={(e) => onChange({ deg: normalizeDeg(Number(e.target.value)), source: 'manual' })}
          className="min-h-11 w-full accent-red-600"
          aria-label="向き（度）"
        />
      </label>
      {value.deg !== null && (
        <Button variant="ghost" className="self-start" onClick={() => onChange({ deg: null, source: null })}>
          向きを未設定にする
        </Button>
      )}
    </fieldset>
  );
}
