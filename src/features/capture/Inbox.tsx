import { useState } from 'react';
import type { SiteData } from '../../shared/db';
import { Empty, Notice, PhotoThumbs } from '../../shared/ui';
import { PhotoEditor } from './PhotoEditor';

// 「未分類」の画面。「場所はあとで」で保存した写真を、後から図面の場所に振り分ける。
// 1枚決めたら、次の未分類の写真を続けて開く

export function Inbox({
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [handled, setHandled] = useState<Set<string>>(new Set());
  const [placedCount, setPlacedCount] = useState(0);

  const unsorted = data.photos.filter((p) => !p.shot_point_id);
  const editing = unsorted.find((p) => p.id === editingId) ?? null;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      <div>
        <h1 className="text-xl font-bold">未分類（{unsorted.length}枚）</h1>
        <p className="mt-1 text-sm text-gray-600">場所を決めていない写真です。写真を押して、図面で場所を選びます。</p>
      </div>
      {placedCount > 0 && <Notice>{placedCount}枚の場所を決めました。</Notice>}
      {unsorted.length === 0 ? (
        <Empty>未分類の写真はありません。</Empty>
      ) : (
        <PhotoThumbs photos={unsorted} onOpen={(photo) => setEditingId(photo.id)} />
      )}
      {editing && (
        <PhotoEditor
          key={editing.id}
          siteId={siteId}
          data={data}
          target={{ kind: 'existing', photo: editing }}
          displayName={displayName}
          title="場所を決める（未分類）"
          onClose={() => setEditingId(null)}
          onSaved={(saved) => {
            const done = new Set(handled).add(saved.id);
            setHandled(done);
            if (saved.shot_point_id) setPlacedCount((n) => n + 1);
            onSaved();
            // 続けて、まだ見ていない未分類の写真を開く
            const next = unsorted.find((p) => !done.has(p.id));
            setEditingId(next?.id ?? null);
          }}
          onDeleted={() => {
            setEditingId(null);
            onSaved();
          }}
        />
      )}
    </div>
  );
}
