import { useState, type ReactNode } from 'react';
import type { SiteData } from '../../shared/db';
import { listRooms } from '../../shared/db/rooms';
import { calibrationFromColumns, formatPosition } from '../../shared/geometry';
import type { Photo } from '../../shared/types';
import { Button, Empty, ErrorBox, PhotoThumbs, formatDateTime, useAsync } from '../../shared/ui';
import { groupByDay, groupByPlace, type PhotoGroup } from './groupPhotos';
import { PhotoDetail } from './PhotoDetail';
import { PhotoFilter } from './PhotoFilter';
import { PlanView, type PlaceSelection } from './PlanView';
import { emptyQuery, searchPhotos, type SearchQuery } from './searchPhotos';

// 現場の画面。上に図面、下に写真の一覧を出し、図面で選んだ場所の写真だけに絞れる。
// PCでは図面と写真を横に並べる

export function SiteHome({
  data,
  onEditPhoto,
  onPlacePhotos,
  onAddPlan,
  onPhotoFirst,
}: {
  data: SiteData;
  onEditPhoto: (photo: Photo) => void;
  /** 場所が未定の写真に、続けて場所を決めていく */
  onPlacePhotos: () => void;
  onAddPlan: () => void;
  /** 図面がまだないとき、先に写真を撮り始める。撮り始めたら渡さない */
  onPhotoFirst?: () => void;
}) {
  const [planId, setPlanId] = useState<string | null>(null);
  const [selection, setSelection] = useState<PlaceSelection>(null);
  const [order, setOrder] = useState<'place' | 'day'>('place');
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState<SearchQuery>(emptyQuery);
  const [photoId, setPhotoId] = useState<string | null>(null);
  const rooms = useAsync(
    async () => (await Promise.all(data.plans.map((p) => listRooms(p.id)))).flat(),
    data.plans.map((p) => p.id).join(),
  );

  if (data.plans.length === 0 && data.photos.length === 0) return <FirstPlan onAddPlan={onAddPlan} onPhotoFirst={onPhotoFirst} />;

  const plan = data.plans.find((p) => p.id === planId) ?? data.plans[0] ?? null;
  const allRooms = rooms.state.status === 'ok' ? rooms.state.data : [];
  const planRooms = plan ? allRooms.filter((r) => r.plan_id === plan.id && r.plan_image_path === plan.image_path) : [];
  const staleRooms = plan ? allRooms.some((r) => r.plan_id === plan.id && r.plan_image_path !== plan.image_path) : false;
  const planPoints = plan ? data.points.filter((p) => p.plan_id === plan.id) : [];
  const planOfPoint = new Map(data.points.map((p) => [p.id, p.plan_id]));
  const pointNames = new Map(data.points.map((p) => [p.id, p.name]));

  // 絞り込みの条件があるときは現場全体から、ないときは表示中の図面の写真と、場所が未定の写真を出す
  const searching = JSON.stringify(query) !== JSON.stringify(emptyQuery);
  const found = searchPhotos(data, query).map((h) => h.photo);
  const listed = searching
    ? found
    : found.filter((p) => !p.shot_point_id || !plan || planOfPoint.get(p.shot_point_id) === plan.id);
  const places = groupByPlace(listed, data, allRooms);

  const selectedPoint = selection?.kind === 'point' ? planPoints.find((p) => p.id === selection.id) : undefined;
  const selectedRoom = selection?.kind === 'room' ? planRooms.find((r) => r.id === selection.id) : undefined;
  const selectedName = selectedPoint?.name ?? selectedRoom?.name ?? null;
  const shown = selectedPoint
    ? listed.filter((p) => p.shot_point_id === selectedPoint.id)
    : selectedRoom
      ? (places.find((g) => g.key === `room:${selectedRoom.id}`)?.photos ?? [])
      : listed;
  const groups = order === 'day' ? groupByDay(shown) : groupByPlace(shown, data, allRooms);
  const openPhoto = data.photos.find((p) => p.id === photoId) ?? null;

  const caption = (group: PhotoGroup) => (photo: Photo) => {
    const place = photo.shot_point_id ? pointNames.get(photo.shot_point_id) : undefined;
    // 見出しで場所がわかるときは、日時だけにする
    return group.kind === 'point' || group.kind === 'unplaced'
      ? formatDateTime(photo.taken_at)
      : `${place ?? '場所が未定'}・${formatDateTime(photo.taken_at)}`;
  };
  const floorOf = (group: PhotoGroup) => (searching ? data.plans.find((p) => p.id === group.planId)?.floor : undefined);

  return (
    <div className="grid gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <section aria-label="図面" className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-20">
        {plan ? (
          <>
            <div className="flex gap-2">
              <select
                aria-label="図面を選ぶ"
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-base font-semibold"
                value={plan.id}
                onChange={(e) => {
                  setPlanId(e.target.value);
                  setSelection(null);
                }}
              >
                {data.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.floor} {p.name}
                  </option>
                ))}
              </select>
              <Button className="shrink-0" onClick={onAddPlan}>
                図面を追加
              </Button>
            </div>
            {rooms.state.status === 'error' && <ErrorBox message={`部屋を読み込めません: ${rooms.state.message}`} onRetry={rooms.reload} />}
            {staleRooms && (
              <p className="text-sm text-amber-800">図面の四隅を直したので、右上のメニューの「図面と現場の設定」で部屋の範囲を決め直してください。</p>
            )}
            <PlanView
              plan={plan}
              points={planPoints}
              photos={data.photos}
              rooms={planRooms}
              selection={selection}
              onSelect={setSelection}
            />
          </>
        ) : (
          <FirstPlan onAddPlan={onAddPlan} />
        )}
      </section>

      <section aria-label="写真" className="flex min-w-0 flex-col gap-3">
        {data.photos.length === 0 && !selectedName ? (
          <NextStep step={2} title="次は写真を追加します">
            下の「撮る」で写真を撮り、図面を押して場所を決めます。撮ってある写真は「写真を選ぶ」から追加できます。
          </NextStep>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-lg font-bold">写真 {shown.length}枚</h2>
              <Button aria-expanded={filterOpen} onClick={() => setFilterOpen(!filterOpen)}>
                {searching ? '絞り込み中' : '絞り込み'}
              </Button>
              <Button onClick={() => setOrder(order === 'place' ? 'day' : 'place')}>
                {order === 'place' ? '日付順にする' : '場所ごとにする'}
              </Button>
            </div>
            {filterOpen && (
              <PhotoFilter
                data={data}
                query={query}
                onChange={(next) => {
                  setQuery(next);
                  setSelection(null);
                }}
              />
            )}
            {searching && !selectedName && <p className="text-sm text-gray-600">すべての図面の写真から探しています。</p>}
            {selectedName && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 px-3 py-1" role="status">
                <p className="min-w-0 text-sm break-all">
                  <b>{selectedName}</b> の写真だけを表示しています
                  {selectedPoint && plan && (
                    <span className="block text-xs text-gray-600">{formatPosition(calibrationFromColumns(plan), selectedPoint)}</span>
                  )}
                </p>
                <Button variant="ghost" className="px-2" onClick={() => setSelection(null)}>
                  すべて表示
                </Button>
              </div>
            )}
            {groups.length === 0 && (
              <Empty>
                {selectedName
                  ? 'この場所の写真はまだありません。'
                  : searching
                    ? '条件に合う写真はありません。条件を減らしてみてください。'
                    : 'この図面の写真はまだありません。'}
              </Empty>
            )}
            {groups.map((group) => (
              <section key={group.key} className="flex flex-col gap-2">
                <div className="flex min-h-11 items-center justify-between gap-2">
                  <h3 className="min-w-0 font-bold break-all">
                    {floorOf(group) && <span className="mr-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs">{floorOf(group)}</span>}
                    {group.title}
                    <span className="ml-2 text-sm font-normal text-gray-500">{group.photos.length}枚</span>
                  </h3>
                  {group.kind === 'unplaced' && plan && (
                    <Button variant="primary" className="shrink-0" onClick={onPlacePhotos}>
                      場所を決める
                    </Button>
                  )}
                </div>
                <PhotoThumbs photos={group.photos} onOpen={(photo) => setPhotoId(photo.id)} caption={caption(group)} />
              </section>
            ))}
          </>
        )}
      </section>

      {openPhoto && (
        <PhotoDetail
          photo={openPhoto}
          data={data}
          onClose={() => setPhotoId(null)}
          onEdit={(photo) => {
            setPhotoId(null);
            onEditPhoto(photo);
          }}
        />
      )}
    </div>
  );
}

function FirstPlan({ onAddPlan, onPhotoFirst }: { onAddPlan: () => void; onPhotoFirst?: () => void }) {
  return (
    <div className="mx-auto w-full max-w-xl p-3">
      <NextStep step={1} title="まず図面を追加します">
        <span className="block">紙の図面をスマホで撮り、四隅を合わせます。写真を撮った場所を、この図面の上に残せるようになります。</span>
        <Button variant="primary" className="mt-4 w-full" onClick={onAddPlan}>
          図面を追加
        </Button>
        {onPhotoFirst && (
          <Button variant="ghost" className="mt-1 w-full" onClick={onPhotoFirst}>
            図面は後にして、先に写真を撮る
          </Button>
        )}
      </NextStep>
    </div>
  );
}

const STEPS = ['図面を追加', '写真を追加', '報告書を作る'];

/** 初めての人に、全体の流れと次にすることを見せる */
function NextStep({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <ol className="mb-4 grid grid-cols-3 gap-2 text-center text-xs">
        {STEPS.map((label, i) => {
          const n = i + 1;
          return (
            <li key={label} aria-current={n === step ? 'step' : undefined} className={n === step ? 'font-bold text-red-700' : 'text-gray-500'}>
              <span
                className={`mx-auto mb-1 flex size-7 items-center justify-center rounded-full text-sm font-bold ${
                  n === step ? 'bg-red-600 text-white' : n < step ? 'bg-gray-700 text-white' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {n < step ? '✓' : n}
              </span>
              {label}
            </li>
          );
        })}
      </ol>
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-1 text-sm text-gray-700">{children}</div>
    </div>
  );
}
