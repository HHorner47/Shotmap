import { useState, type FormEvent } from 'react';
import { calibrationFromColumns } from '../../shared/geometry';
import { errorMessage } from '../../shared/db';
import type { Plan, Site } from '../../shared/types';
import { Button, Dialog, Empty, ErrorBox, Loading, TextField, useAsync } from '../../shared/ui';
import { createSite, deleteSite, listPlans, renameSite } from './api';
import { PlanEditor } from './PlanEditor';
import { RoomEditor } from './RoomEditor';
import { PlanWizard } from './PlanWizard';
import { check, siteNameSchema } from './schema';

// 「現場と図面」の画面。現場の追加・名前の変更・削除と、その現場の図面の一覧

const section = 'flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4';

type Props = {
  teamId: string;
  sites: Site[];
  site: Site | null;
  /** 現場を足したり消したりしたとき。App が一覧を読み込み直し、siteId を選ぶ */
  onSitesChanged: (selectSiteId?: string) => void;
  /** 図面を変えたとき。他の画面の図面も読み込み直す */
  onPlansChanged?: () => void;
};

export function SitesAndPlans({ teamId, sites, site, onSitesChanged, onPlansChanged }: Props) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 p-4">
      {site ? (
        <>
          <PlanList key={site.id} site={site} onPlansChanged={onPlansChanged} />
          <SiteForm key={`edit-${site.id}`} site={site} onSitesChanged={onSitesChanged} />
        </>
      ) : (
        <Empty>まず現場を追加してください。</Empty>
      )}
      <NewSite teamId={teamId} first={sites.length === 0} onCreated={(id) => onSitesChanged(id)} />
    </div>
  );
}

function PlanList({ site, onPlansChanged }: { site: Site; onPlansChanged?: () => void }) {
  const { state, reload } = useAsync(() => listPlans(site.id), site.id);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const changed = () => {
    reload();
    onPlansChanged?.();
  };

  const plans = state.status === 'ok' ? state.data : [];
  const editing = plans.find((p) => p.id === editingId) ?? null;

  return (
    <section className={section}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">「{site.name}」の図面</h2>
        <Button variant="primary" className="shrink-0" onClick={() => setAdding(true)}>
          図面を追加
        </Button>
      </div>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={reload} />}
      {state.status === 'ok' && plans.length === 0 && (
        <Empty>図面がありません。紙の図面をスマホで撮って追加します。</Empty>
      )}
      {plans.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {plans.map((plan) => (
            <PlanRow key={plan.id} plan={plan} onOpen={() => setEditingId(plan.id)} />
          ))}
        </ul>
      )}
      {adding && (
        <PlanWizard
          siteId={site.id}
          onClose={() => setAdding(false)}
          onCreated={(plan) => {
            setAdding(false);
            changed();
            setEditingId(plan.id);
          }}
        />
      )}
      {editing && (
        <PlanEditor
          plan={editing}
          onClose={() => setEditingId(null)}
          onChanged={changed}
          onDeleted={() => {
            setEditingId(null);
            changed();
          }}
        />
      )}
    </section>
  );
}

function PlanRow({ plan, onOpen }: { plan: Plan; onOpen: () => void }) {
  const [rooms, setRooms] = useState(false);
  const calibrated = calibrationFromColumns(plan) !== null;
  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 break-all">
        <p className="font-semibold">
          <span className="mr-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">{plan.floor}</span>
          {plan.name}
        </p>
        <p className="text-xs text-gray-500">
          {calibrated ? '基準点あり' : '基準点が未設定'}・方位 {plan.north_deg}°
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-1">
        <Button className="px-2" onClick={() => setRooms(true)}>部屋設定</Button>
        <Button className="px-2" onClick={onOpen}>開く</Button>
      </div>
      {rooms && (
        <Dialog wide title={plan.name} onClose={() => setRooms(false)}>
          <RoomEditor plan={plan} onClose={() => setRooms(false)} />
        </Dialog>
      )}
    </li>
  );
}

function SiteForm({ site, onSitesChanged }: { site: Site; onSitesChanged: (id?: string) => void }) {
  const [name, setName] = useState(site.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const rename = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const n = check(siteNameSchema, name);
    if (!n.ok) return setError(n.message);
    setBusy(true);
    try {
      await renameSite(site, n.value);
      onSitesChanged(site.id);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`現場「${site.name}」を消しますか？図面、写真、報告書のある現場は消せません。`)) return;
    setError('');
    setBusy(true);
    try {
      await deleteSite(site.id);
      onSitesChanged();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={rename} noValidate className={section}>
      <h2 className="font-bold">現場の設定</h2>
      <TextField label="現場名" value={name} onChange={(e) => setName(e.target.value)} />
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || name.trim() === site.name}>
          現場名を保存
        </Button>
        <Button variant="danger" onClick={() => void remove()} disabled={busy}>
          現場を消す
        </Button>
      </div>
    </form>
  );
}

function NewSite({ teamId, first, onCreated }: { teamId: string; first: boolean; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const n = check(siteNameSchema, name);
    if (!n.ok) return setError(n.message);
    setBusy(true);
    try {
      const site = await createSite(teamId, n.value);
      setName('');
      onCreated(site.id);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={section}>
      <h2 className="font-bold">{first ? '現場を追加' : '別の現場を追加'}</h2>
      <TextField label="現場名" placeholder="例: 天神ビル新築工事" value={name} onChange={(e) => setName(e.target.value)} />
      {error && <ErrorBox message={error} />}
      <Button type="submit" variant={first ? 'primary' : 'secondary'} disabled={busy} className="self-start">
        現場を追加
      </Button>
    </form>
  );
}
