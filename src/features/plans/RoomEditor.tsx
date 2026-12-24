import { useState } from 'react';
import { errorMessage } from '../../shared/db';
import { createRoom, deleteRoom, listRooms, resetRoom, updateRoom, type PlanRoom } from '../../shared/db/rooms';
import type { Point } from '../../shared/geometry';
import { checkPolygon, polygonsOverlap } from '../../shared/geometry/polygon';
import type { Plan } from '../../shared/types';
import { Button, ErrorBox, ImageStage, Loading, TextField, useAsync, useSignedUrl } from '../../shared/ui';
import { RoomLayer, roomIdOf, svgPoints } from '../../shared/ui/RoomLayer';

type Draft = { room?: PlanRoom; name: string; vertices: Point[]; drawing: boolean };

export function RoomEditor({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const image = useSignedUrl('plans', plan.image_path);
  const { state, reload } = useAsync(() => listRooms(plan.id), plan.id);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rooms = state.status === 'ok' ? state.data : [];
  const active = rooms.filter(r => r.plan_image_path === plan.image_path);
  const current = draft?.room;
  const stale = current && current.plan_image_path !== plan.image_path;
  const drawing = draft?.drawing;
  const vertices = draft?.vertices ?? [];

  function select(room?: PlanRoom) {
    setError('');
    setDraft({ room, name: room?.name ?? '', vertices: [], drawing: !room });
  }

  function draw(next: Point[]) {
    if (!draft || busy) return;
    setError('');
    setDraft({ ...draft, drawing: true, vertices: next });
  }

  async function save(remove = false) {
    if (!draft || busy) return;
    if (remove && !window.confirm('「' + current?.name + '」を削除しますか？ 写真と地点は残ります。')) return;
    setError('');
    setBusy(true);
    try {
      if (remove && current) {
        await deleteRoom(current);
      } else {
        const name = draft.name.trim();
        if (!name) throw new Error('部屋名を入力してください');
        if (rooms.some(r => r.id !== current?.id && r.name === name)) throw new Error('同じ名前の部屋があります');
        if (drawing) {
          checkPolygon(vertices, plan.width, plan.height);
          const overlap = active.find(r => r.id !== current?.id && polygonsOverlap(r.vertices, vertices));
          if (overlap) throw new Error('「' + overlap.name + '」と範囲が重なっています');
        }
        if (!current) await createRoom(plan, name, vertices);
        else if (stale && drawing) await resetRoom(plan, current, vertices);
        else await updateRoom(plan, current, name, drawing ? vertices : undefined);
      }
      setDraft(null);
      reload();
    } catch (e) {
      setError(errorMessage(e));
      reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">部屋設定</h3>
        {!draft && <Button onClick={onClose}>設定を終了</Button>}
      </div>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={reload} />}
      {image.error && <ErrorBox message={image.error} />}
      <p className="text-sm text-gray-600">{drawing
        ? '角を順番に3点以上タップ。最後は自動で閉じます。頂点はドラッグで移動できます。'
        : '「部屋を追加」で範囲を描きます。登録済みの部屋は図面または一覧から選択できます。'}</p>
      <ImageStage src={image.url} width={plan.width} height={plan.height} label="部屋の範囲"
        onTap={(p, target) => {
          if (busy || !image.url) return;
          if (drawing) {
            if (p.x >= 0 && p.x <= plan.width && p.y >= 0 && p.y <= plan.height) draw([...vertices, p]);
          } else if (!draft) {
            const hit = active.find(r => r.id === roomIdOf(target));
            if (hit) select(hit);
          }
        }}
        onHandleMove={drawing ? (index, p) => draw(vertices.map((v, i) => i === Number(index)
          ? { x: Math.max(0, Math.min(plan.width, p.x)), y: Math.max(0, Math.min(plan.height, p.y)) } : v)) : undefined}>
        {unit => <>
          <RoomLayer unit={unit} rooms={active.filter(r => !drawing || r.id !== current?.id)} selected={current?.id} />
          {drawing && <>
            <polygon points={svgPoints(vertices)} stroke="#dc2626" strokeWidth={2 * unit} fill="#dc2626" fillOpacity={0.15} />
            {vertices.map((p, i) => (
              <g key={i} data-handle={i} className="cursor-move">
                <circle cx={p.x} cy={p.y} r={18 * unit} fill="transparent" />
                <circle cx={p.x} cy={p.y} r={6 * unit} fill="#dc2626" stroke="white" strokeWidth={2 * unit} />
              </g>
            ))}
          </>}
        </>}
      </ImageStage>
      {error && <ErrorBox message={error} />}
      {draft ? (
        <fieldset disabled={busy} className="flex min-w-0 flex-col gap-2">
          <TextField label="部屋名" value={draft.name} disabled={!!stale && drawing}
            onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="例：事務室" />
          {stale && <p className="text-sm text-amber-800">再補正のため要再設定です。新しい範囲を保存するまで集計されません。</p>}
          <div className="flex flex-wrap items-center gap-2">
            {drawing ? <>
              <span>{vertices.length}点</span>
              <Button disabled={!vertices.length} onClick={() => draw(vertices.slice(0, -1))}>1点戻す</Button>
              <Button onClick={() => draw([])}>描き直す</Button>
            </> : current && <Button onClick={() => draw(stale ? [] : current.vertices)}
              disabled={!!stale && draft.name !== current.name}>{stale ? '範囲を再設定' : '範囲を編集'}</Button>}
            <Button variant="primary" disabled={!draft.name.trim() || (drawing && vertices.length < 3)}
              onClick={() => void save()}>{busy ? '処理中…' : '保存'}</Button>
            <Button onClick={() => { setDraft(null); setError(''); }}>キャンセル</Button>
            {current && <Button variant="danger" onClick={() => void save(true)}>削除</Button>}
          </div>
        </fieldset>
      ) : state.status === 'ok' && (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={!image.url} onClick={() => select()}>部屋を追加</Button>
          {rooms.map(r => <Button key={r.id} onClick={() => select(r)} className="break-all">
            {r.name}{r.plan_image_path !== plan.image_path && '（要再設定）'}
          </Button>)}
        </div>
      )}
    </section>
  );
}
