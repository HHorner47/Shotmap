import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../shared/db';
import type { Site } from '../../shared/types';
import { Button, ErrorBox, TextField } from '../../shared/ui';
import { createSite } from './api';
import { check, siteNameSchema } from './schema';

// 現場の一覧。初めて開いたときと、現場を切り替えるときに出す

export function SiteList({ teamId, sites, onOpen, onCreated }: {
  teamId: string;
  sites: Site[];
  onOpen: (siteId: string) => void;
  onCreated: (siteId: string) => void;
}) {
  const first = sites.length === 0;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <div>
        <h1 className="text-xl font-bold">{first ? '最初の現場を作ります' : '現場を選ぶ'}</h1>
        {first && <p className="mt-1 text-sm text-gray-700">現場ごとに、図面と写真と報告書をまとめます。</p>}
      </div>
      {!first && (
        <ul className="flex flex-col gap-2">
          {sites.map((site) => (
            <li key={site.id}>
              <button
                type="button"
                onClick={() => onOpen(site.id)}
                className="flex min-h-14 w-full items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-4 text-left font-bold hover:border-red-400"
              >
                <span className="min-w-0 break-all">{site.name}</span>
                <span aria-hidden className="text-gray-400">
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <NewSite teamId={teamId} first={first} onCreated={onCreated} />
    </div>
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
      onCreated(site.id);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
      {!first && <h2 className="font-bold">新しい現場を作る</h2>}
      <TextField label="現場名" placeholder="例: 天神ビル新築工事" value={name} onChange={(e) => setName(e.target.value)} />
      {error && <ErrorBox message={error} />}
      <Button type="submit" variant={first ? 'primary' : 'secondary'} disabled={busy} className="self-start">
        現場を作る
      </Button>
    </form>
  );
}
