import type { SiteData } from '../../shared/db';
import { PHOTO_LABELS } from '../../shared/types';
import { Button, SelectField, TextField } from '../../shared/ui';
import { emptyQuery, floorsOf, type SearchQuery } from './searchPhotos';

// 写真の一覧の絞り込み（キーワード、階、ラベル、撮影日）

export function PhotoFilter({ data, query, onChange }: { data: SiteData; query: SearchQuery; onChange: (query: SearchQuery) => void }) {
  const set = (patch: Partial<SearchQuery>) => onChange({ ...query, ...patch });
  return (
    <form
      role="search"
      onSubmit={(e) => e.preventDefault()}
      className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3"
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
        <TextField label="撮影日（から）" type="date" value={query.from} onChange={(e) => set({ from: e.target.value })} />
        <TextField label="撮影日（まで）" type="date" value={query.to} onChange={(e) => set({ to: e.target.value })} />
      </div>
      <Button variant="ghost" className="self-start" onClick={() => onChange(emptyQuery)}>
        条件をクリア
      </Button>
    </form>
  );
}
