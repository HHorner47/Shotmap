import { useState, type ReactNode } from 'react';
import type { SiteData } from '../../shared/db';
import { PHOTO_LABELS, type Photo } from '../../shared/types';
import { Button, Empty, PhotoThumbs, SelectField, TextField, formatDateTime } from '../../shared/ui';
import { PhotoDetail } from './PhotoDetail';
import { emptyQuery, floorsOf, searchPhotos, type SearchQuery } from './searchPhotos';

// 「探す」の画面。キーワード、階、ラベル、撮影日で写真を絞り込む

export function Search({
  data,
  onEditPhoto,
  photoActions,
}: {
  data: SiteData;
  onEditPhoto: (photo: Photo) => void;
  /** 写真の詳細に足すボタン（報告書に入れるなど） */
  photoActions?: (photo: Photo) => ReactNode;
}) {
  const [query, setQuery] = useState<SearchQuery>(emptyQuery);
  const [openId, setOpenId] = useState<string | null>(null);

  const hits = searchPhotos(data, query);
  const byId = new Map(hits.map((h) => [h.photo.id, h]));
  const open = data.photos.find((p) => p.id === openId) ?? null;
  const set = (patch: Partial<SearchQuery>) => setQuery({ ...query, ...patch });
  const filtered = JSON.stringify(query) !== JSON.stringify(emptyQuery);

  return (
    <div className="flex flex-col gap-4 p-3 sm:p-4 lg:flex-row lg:items-start">
      <form
        role="search"
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 lg:sticky lg:top-40 lg:w-80 lg:shrink-0"
      >
        <TextField
          label="キーワード"
          type="search"
          placeholder="メモ、地点名、撮影者など"
          hint="空白で区切ると、すべてを含む写真を探します"
          value={query.keyword}
          onChange={(e) => set({ keyword: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-2">
          <SelectField label="階" value={query.floor} onChange={(e) => set({ floor: e.target.value })}>
            <option value="">すべて</option>
            {floorsOf(data).map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </SelectField>
          <SelectField label="ラベル" value={query.label} onChange={(e) => set({ label: e.target.value })}>
            <option value="">すべて</option>
            {PHOTO_LABELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TextField label="撮影日（から）" type="date" value={query.from} onChange={(e) => set({ from: e.target.value })} />
          <TextField label="撮影日（まで）" type="date" value={query.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
        {filtered && (
          <Button variant="ghost" className="self-start" onClick={() => setQuery(emptyQuery)}>
            条件をクリア
          </Button>
        )}
      </form>

      <section aria-live="polite" className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="text-sm font-bold text-gray-600">{hits.length}枚</h2>
        {data.photos.length === 0 ? (
          <Empty>この現場にはまだ写真がありません。</Empty>
        ) : hits.length === 0 ? (
          <Empty>条件に合う写真はありません。条件を減らしてみてください。</Empty>
        ) : (
          <PhotoThumbs
            photos={hits.map((h) => h.photo)}
            onOpen={(photo) => setOpenId(photo.id)}
            caption={(photo) => {
              const hit = byId.get(photo.id);
              return `${hit?.floor ? `${hit.floor} ` : ''}${hit?.pointName ?? '未分類'}・${formatDateTime(photo.taken_at)}`;
            }}
          />
        )}
      </section>

      {open && (
        <PhotoDetail
          photo={open}
          data={data}
          onClose={() => setOpenId(null)}
          onEdit={(photo) => {
            setOpenId(null);
            onEditPhoto(photo);
          }}
          actions={photoActions?.(open)}
        />
      )}
    </div>
  );
}
