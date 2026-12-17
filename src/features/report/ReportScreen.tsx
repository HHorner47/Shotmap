import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { errorMessage, type SiteData } from '../../shared/db';
import { saveBlob } from '../../shared/media';
import { PHOTO_LABELS, type Photo, type Report, type ReportPhoto } from '../../shared/types';
import {
  Button,
  Dialog,
  Empty,
  ErrorBox,
  Loading,
  Notice,
  SelectField,
  TextArea,
  TextField,
  formatDateTime,
  toLocalInput,
  useAsync,
  useSignedUrls,
} from '../../shared/ui';
import {
  addToReport,
  createReport,
  deleteReport,
  listReportPhotos,
  listReports,
  removeFromReport,
  reorder,
  updateMemo,
  updateReport,
} from './api';
import { moveItem, safeFileName } from './order';
import { buildReportPdf, type ReportItem } from './pdf';

// 「報告書」の画面。報告書を作り、写真を選んで並べ替え、メモを直して、PDFで保存する

const section = 'flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4';
const today = () => toLocalInput(new Date().toISOString()).slice(0, 10);

const metaSchema = z.object({
  title: z.string().trim().min(1, '報告書の名前を入れてください').max(60, '報告書の名前は60文字以内にしてください'),
  author: z.string().trim().max(30, '作成者は30文字以内にしてください'),
  report_date: z.string().regex(/^\d{4}-\d\d-\d\d$/, '作成日を入れてください'),
});
const memoSchema = z.string().trim().max(500, 'メモは500文字以内にしてください');

type Meta = z.infer<typeof metaSchema>;

function readMeta(value: Meta): { ok: true; value: Meta } | { ok: false; message: string } {
  const parsed = metaSchema.safeParse(value);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, message: parsed.error.issues[0]?.message ?? '入力を確かめてください' };
}

export function ReportScreen({
  siteId,
  siteName,
  data,
  displayName,
  onPhotosChanged,
}: {
  siteId: string;
  siteName: string;
  data: SiteData;
  displayName: string;
  /** 写真のメモを直したとき。App が現場のデータを読み込み直す */
  onPhotosChanged: () => void;
}) {
  const { state, reload } = useAsync(() => listReports(siteId), siteId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const reports = state.status === 'ok' ? state.data : [];
  const selected = reports.find((r) => r.id === selectedId) ?? reports[0] ?? null;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 p-3 sm:p-4">
      <div className="flex flex-wrap items-end gap-2">
        {reports.length > 0 && (
          <SelectField
            label="報告書"
            className="min-w-0 flex-1 sm:max-w-md"
            value={selected?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {reports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}（{r.report_date}）
              </option>
            ))}
          </SelectField>
        )}
        <Button variant={reports.length ? 'secondary' : 'primary'} onClick={() => setCreating(true)}>
          新しい報告書
        </Button>
      </div>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={reload} />}
      {state.status === 'ok' && !reports.length && <Empty>報告書はまだありません。「新しい報告書」から作ります。</Empty>}
      {selected && (
        <ReportEditor
          key={selected.id}
          report={selected}
          siteName={siteName}
          data={data}
          onReportChanged={reload}
          onDeleted={() => {
            setSelectedId(null);
            reload();
          }}
          onPhotosChanged={onPhotosChanged}
        />
      )}
      {creating && (
        <NewReport
          siteId={siteId}
          author={displayName}
          onClose={() => setCreating(false)}
          onCreated={(report) => {
            setCreating(false);
            setSelectedId(report.id);
            reload();
          }}
        />
      )}
    </div>
  );
}

function NewReport({
  siteId,
  author,
  onClose,
  onCreated,
}: {
  siteId: string;
  author: string;
  onClose: () => void;
  onCreated: (report: Report) => void;
}) {
  const [meta, setMeta] = useState<Meta>({ title: '配筋検査 報告書', author, report_date: today() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const value = readMeta(meta);
    if (!value.ok) return setError(value.message);
    setBusy(true);
    try {
      onCreated(await createReport(siteId, value.value));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Dialog title="新しい報告書" onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <MetaFields meta={meta} onChange={setMeta} />
        {error && <ErrorBox message={error} />}
        <Button type="submit" variant="primary" disabled={busy} className="self-start">
          作る
        </Button>
      </form>
    </Dialog>
  );
}

function MetaFields({ meta, onChange }: { meta: Meta; onChange: (meta: Meta) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <TextField label="報告書の名前" value={meta.title} onChange={(e) => onChange({ ...meta, title: e.target.value })} />
      <TextField label="作成者" value={meta.author} onChange={(e) => onChange({ ...meta, author: e.target.value })} />
      <TextField label="作成日" type="date" value={meta.report_date} onChange={(e) => onChange({ ...meta, report_date: e.target.value })} />
    </div>
  );
}

type Row = { link: ReportPhoto; item: ReportItem };

function ReportEditor({
  report,
  siteName,
  data,
  onReportChanged,
  onDeleted,
  onPhotosChanged,
}: {
  report: Report;
  siteName: string;
  data: SiteData;
  onReportChanged: () => void;
  onDeleted: () => void;
  onPhotosChanged: () => void;
}) {
  const links = useAsync(() => listReportPhotos(report.id), report.id);
  const [meta, setMeta] = useState<Meta>({ title: report.title, author: report.author, report_date: report.report_date });
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const photos = new Map(data.photos.map((p) => [p.id, p]));
  const points = new Map(data.points.map((p) => [p.id, p]));
  const plans = new Map(data.plans.map((p) => [p.id, p]));
  const linkRows = links.state.status === 'ok' ? links.state.data : [];
  // 未分類に戻った写真などは載せない（報告書に入れる写真には撮影地点が要る: spec.md 8章）
  const rows: Row[] = linkRows.flatMap((link) => {
    const photo = photos.get(link.photo_id);
    const point = photo?.shot_point_id ? points.get(photo.shot_point_id) : undefined;
    const plan = point ? plans.get(point.plan_id) : undefined;
    return photo && point && plan ? [{ link, item: { photo, point, plan } }] : [];
  });
  const hidden = linkRows.length - rows.length;
  const thumbs = useSignedUrls(
    'photos',
    rows.map((r) => r.item.photo.thumb_path),
  );

  const run = async (label: string, action: () => Promise<void>) => {
    setError('');
    setNotice('');
    setBusy(label);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  const saveMeta = (event: FormEvent) => {
    event.preventDefault();
    const value = readMeta(meta);
    if (!value.ok) return setError(value.message);
    void run('meta', async () => {
      await updateReport(report, value.value);
      onReportChanged();
      setNotice('報告書の情報を保存しました');
    });
  };

  const move = (index: number, delta: number) =>
    run('order', async () => {
      const next = moveItem(
        rows.map((r) => r.item.photo.id),
        index,
        delta,
      );
      await reorder(report, linkRows, next);
      links.reload();
    });

  const remove = (photoId: string) =>
    run('order', async () => {
      await removeFromReport(report.id, photoId);
      links.reload();
    });

  const exportPdf = () =>
    run('pdf', async () => {
      const blob = await buildReportPdf(report, siteName, rows.map((r) => r.item), (page, pages) =>
        setNotice(`PDFを作っています… ${page} / ${pages}ページ`),
      );
      saveBlob(blob, `${safeFileName(report.title)}_${report.report_date}.pdf`);
      setNotice('PDFを保存しました');
    });

  const confirmDelete = () => {
    if (!window.confirm(`報告書「${report.title}」を消しますか？写真は消えません。`)) return;
    void run('delete', async () => {
      await deleteReport(report);
      onDeleted();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={saveMeta} noValidate className={section}>
        <MetaFields meta={meta} onChange={setMeta} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy !== ''}>
            情報を保存
          </Button>
          <Button variant="danger" onClick={confirmDelete} disabled={busy !== ''}>
            報告書を消す
          </Button>
        </div>
      </form>

      <section className={section}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">載せる写真（{rows.length}枚）</h2>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setPicking(true)} disabled={busy !== ''}>
              写真を選んで追加
            </Button>
            <Button variant="primary" onClick={() => void exportPdf()} disabled={busy !== '' || rows.length === 0}>
              {busy === 'pdf' ? 'PDFを作成中…' : 'PDFで保存'}
            </Button>
          </div>
        </div>
        {error && <ErrorBox message={error} />}
        {notice && <Notice>{notice}</Notice>}
        {hidden > 0 && <p className="text-sm text-amber-700">未分類に戻った写真など{hidden}枚は、場所がないので載せていません。</p>}
        {links.state.status === 'loading' && <Loading />}
        {links.state.status === 'error' && <ErrorBox message={links.state.message} onRetry={links.reload} />}
        {links.state.status === 'ok' && rows.length === 0 && <Empty>「写真を選んで追加」から、載せる写真を選びます。</Empty>}
        <ol className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <li key={row.link.photo_id} className="grid gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-[8rem_1fr_auto]">
              <div className="aspect-[4/3] overflow-hidden rounded bg-gray-100">
                {thumbs.get(row.item.photo.thumb_path) && (
                  <img src={thumbs.get(row.item.photo.thumb_path)} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-semibold">
                  No.{index + 1} {row.item.point.name}
                </p>
                <p className="text-xs text-gray-500">
                  {row.item.plan.floor} {row.item.plan.name}・{formatDateTime(row.item.photo.taken_at)}
                  {row.item.photo.label ? `・${row.item.photo.label}` : ''}
                </p>
                <MemoEditor
                  key={row.item.photo.updated_at}
                  photo={row.item.photo}
                  onSaved={() => {
                    onPhotosChanged();
                    setNotice('メモを保存しました（元の写真のメモも変わります）');
                  }}
                />
              </div>
              <div className="flex gap-1 sm:flex-col">
                <Button aria-label="上へ" onClick={() => void move(index, -1)} disabled={busy !== '' || index === 0}>
                  ↑
                </Button>
                <Button aria-label="下へ" onClick={() => void move(index, 1)} disabled={busy !== '' || index === rows.length - 1}>
                  ↓
                </Button>
                <Button variant="danger" onClick={() => void remove(row.link.photo_id)} disabled={busy !== ''}>
                  外す
                </Button>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {picking && (
        <PhotoPicker
          data={data}
          exclude={new Set(linkRows.map((l) => l.photo_id))}
          onClose={() => setPicking(false)}
          onPick={async (chosen) => {
            const added = await addToReport(report, linkRows, chosen);
            setPicking(false);
            links.reload();
            setNotice(`${added}枚を追加しました`);
          }}
        />
      )}
    </div>
  );
}

function MemoEditor({ photo, onSaved }: { photo: Photo; onSaved: () => void }) {
  const [memo, setMemo] = useState(photo.memo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = memo.trim() !== photo.memo;

  const save = async () => {
    setError('');
    const value = memoSchema.safeParse(memo);
    if (!value.success) return setError(value.error.issues[0]?.message ?? 'メモを確かめてください');
    setBusy(true);
    try {
      await updateMemo(photo, value.data);
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <TextArea label="メモ" rows={2} value={memo} onChange={(e) => setMemo(e.target.value)} />
      {error && <ErrorBox message={error} />}
      {changed && (
        <Button className="self-start" onClick={() => void save()} disabled={busy}>
          メモを保存
        </Button>
      )}
    </div>
  );
}

function PhotoPicker({
  data,
  exclude,
  onClose,
  onPick,
}: {
  data: SiteData;
  exclude: Set<string>;
  onClose: () => void;
  onPick: (photos: Photo[]) => Promise<void>;
}) {
  const [keyword, setKeyword] = useState('');
  const [label, setLabel] = useState('');
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const points = new Map(data.points.map((p) => [p.id, p]));
  const plans = new Map(data.plans.map((p) => [p.id, p]));
  const words = keyword.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  // 場所のある写真だけを選べる（spec.md 8章）
  const candidates = data.photos.filter((p) => {
    const point = p.shot_point_id ? points.get(p.shot_point_id) : undefined;
    if (!point || exclude.has(p.id)) return false;
    if (label && p.label !== label) return false;
    const plan = plans.get(point.plan_id);
    const text = [p.memo, p.photographer, p.label ?? '', point.name, plan?.name ?? '', plan?.floor ?? '']
      .join(' ')
      .normalize('NFKC')
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
  const thumbs = useSignedUrls(
    'photos',
    candidates.map((p) => p.thumb_path),
  );

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setChosen(next);
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await onPick(data.photos.filter((p) => chosen.has(p.id)));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Dialog title="報告書に載せる写真を選ぶ" onClose={onClose} wide>
      <div className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
          <TextField label="キーワード" type="search" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
          <SelectField label="ラベル" value={label} onChange={(e) => setLabel(e.target.value)}>
            <option value="">すべて</option>
            {PHOTO_LABELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </SelectField>
        </div>
        <p className="text-xs text-gray-500">場所を決めた写真だけを選べます。未分類の写真は、先に場所を決めてください。</p>
        {candidates.length === 0 ? (
          <Empty>選べる写真がありません。</Empty>
        ) : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {candidates.map((p) => {
              const point = p.shot_point_id ? points.get(p.shot_point_id) : undefined;
              const on = chosen.has(p.id);
              return (
                <li key={p.id}>
                  <label
                    className={`block cursor-pointer overflow-hidden rounded-lg border-2 bg-white ${on ? 'border-red-600' : 'border-gray-200'}`}
                  >
                    <div className="relative aspect-[4/3] bg-gray-100">
                      {thumbs.get(p.thumb_path) && <img src={thumbs.get(p.thumb_path)} alt="" className="h-full w-full object-cover" />}
                      <input
                        type="checkbox"
                        className="absolute top-2 left-2 size-6 accent-red-600"
                        checked={on}
                        onChange={() => toggle(p.id)}
                        aria-label={`${point?.name ?? ''} ${formatDateTime(p.taken_at)} を選ぶ`}
                      />
                    </div>
                    <span className="block truncate px-2 py-1 text-xs">
                      {point?.name}・{formatDateTime(p.taken_at)}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {error && <ErrorBox message={error} />}
        <div className="sticky bottom-0 flex gap-2 bg-white pt-2">
          <Button variant="primary" onClick={() => void submit()} disabled={busy || chosen.size === 0}>
            {chosen.size}枚を追加
          </Button>
          <Button onClick={onClose} disabled={busy}>
            やめる
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
