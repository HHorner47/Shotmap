import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../shared/db';
import type { TeamContext, TeamInvite } from '../../shared/types';
import { Button, Empty, ErrorBox, Loading, Notice, TextField, useAsync } from '../../shared/ui';
import {
  createInvite,
  deleteInvite,
  getTeam,
  listInvites,
  listMembers,
  removeMember,
  renameTeam,
  updateDisplayName,
} from './api';
import { check, displayNameSchema, teamNameSchema } from './schema';

// チームの設定。表示名の変更はだれでも、チーム名・招待・メンバーを外すのはownerだけ（spec.md 6章）

type Props = {
  team: TeamContext;
  /** 表示名やチーム名を変えたとき。App がチームの一覧を読み込み直す */
  onChanged: () => void;
  /** 自分がチームを抜けたとき */
  onLeft: () => void;
};

const section = 'flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4';
const formatDateTime = (iso: string) => new Date(iso).toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' });

export function TeamSettings({ team, onChanged, onLeft }: Props) {
  const isOwner = team.role === 'owner';
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-xl font-bold">チーム「{team.teamName}」</h1>
      <DisplayNameForm team={team} onChanged={onChanged} />
      <Members team={team} />
      {isOwner && <Invites teamId={team.teamId} />}
      {isOwner && <TeamNameForm team={team} onChanged={onChanged} />}
      {!isOwner && <LeaveTeam team={team} onLeft={onLeft} />}
    </div>
  );
}

function DisplayNameForm({ team, onChanged }: { team: TeamContext; onChanged: () => void }) {
  const [name, setName] = useState(team.displayName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaved(false);
    const value = check(displayNameSchema, name);
    if (!value.ok) return setError(value.message);
    setBusy(true);
    try {
      await updateDisplayName(team.teamId, team.userId, value.value);
      setSaved(true);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={section}>
      <h2 className="font-bold">自分の表示名</h2>
      <TextField
        label="表示名"
        hint="これから追加する写真の撮影者に入ります。追加済みの写真の撮影者は変わりません"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {error && <ErrorBox message={error} />}
      {saved && <Notice>表示名を変えました</Notice>}
      <Button type="submit" disabled={busy || name.trim() === team.displayName} className="self-start">
        表示名を保存
      </Button>
    </form>
  );
}

function Members({ team }: { team: TeamContext }) {
  const { state, reload } = useAsync(() => listMembers(team.teamId), team.teamId);
  const [error, setError] = useState('');

  const remove = async (userId: string, name: string) => {
    if (!window.confirm(`${name}さんをチームから外しますか？追加した写真は残ります。`)) return;
    setError('');
    try {
      await removeMember(team.teamId, userId);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <section className={section}>
      <h2 className="font-bold">メンバー</h2>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={reload} />}
      {state.status === 'ok' && (
        <ul className="divide-y divide-gray-100">
          {state.data.map((member) => (
            <li key={member.user_id} className="flex min-h-11 items-center justify-between gap-2 py-1">
              <span>
                {member.display_name}
                {member.user_id === team.userId && <span className="ml-1 text-xs text-gray-500">（自分）</span>}
                {member.role === 'owner' && (
                  <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">owner</span>
                )}
              </span>
              {team.role === 'owner' && member.role !== 'owner' && (
                <Button variant="danger" onClick={() => void remove(member.user_id, member.display_name)}>
                  外す
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorBox message={error} />}
    </section>
  );
}

function Invites({ teamId }: { teamId: string }) {
  const { state, reload } = useAsync(() => listInvites(teamId), teamId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const create = async () => {
    setError('');
    setBusy(true);
    try {
      await createInvite(teamId);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (code: string) => {
    if (!window.confirm('この招待コードを止めますか？まだ使っていない人は入れなくなります。')) return;
    setError('');
    try {
      await deleteInvite(code);
      reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const copy = async (invite: TeamInvite) => {
    setError('');
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopied(invite.code);
    } catch {
      setError('コピーできませんでした。コードを長押しして選んでください');
    }
  };

  return (
    <section className={section}>
      <h2 className="font-bold">招待</h2>
      <p className="text-sm text-gray-600">
        コードを渡すと、相手はログインして「招待コードで入る」から参加できます。期限は作ってから7日で、期限内なら何人でも使えます。
      </p>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <ErrorBox message={state.message} onRetry={reload} />}
      {state.status === 'ok' && state.data.length === 0 && <Empty>使える招待コードはありません</Empty>}
      {state.status === 'ok' && state.data.length > 0 && (
        <ul className="flex flex-col gap-2">
          {state.data.map((invite) => (
            <li key={invite.code} className="rounded-lg bg-gray-50 p-3">
              <code className="block break-all font-mono text-sm select-all">{invite.code}</code>
              <span className="mt-1 block text-xs text-gray-500">{formatDateTime(invite.expires_at)}まで</span>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button onClick={() => void copy(invite)}>{copied === invite.code ? 'コピーしました' : 'コピー'}</Button>
                <Button variant="danger" onClick={() => void remove(invite.code)}>
                  止める
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorBox message={error} />}
      <Button variant="primary" disabled={busy} onClick={() => void create()} className="self-start">
        招待コードを作る
      </Button>
    </section>
  );
}

function TeamNameForm({ team, onChanged }: { team: TeamContext; onChanged: () => void }) {
  const [name, setName] = useState(team.teamName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const value = check(teamNameSchema, name);
    if (!value.ok) return setError(value.message);
    setBusy(true);
    try {
      // 読み込んだときの updated_at を条件にして、他の人の変更を上書きしない（spec.md 6章）
      const current = await getTeam(team.teamId);
      await renameTeam(current, value.value);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={section}>
      <h2 className="font-bold">チーム名</h2>
      <TextField label="チーム名" value={name} onChange={(e) => setName(e.target.value)} />
      {error && <ErrorBox message={error} />}
      <Button type="submit" disabled={busy || name.trim() === team.teamName} className="self-start">
        チーム名を保存
      </Button>
    </form>
  );
}

function LeaveTeam({ team, onLeft }: { team: TeamContext; onLeft: () => void }) {
  const [error, setError] = useState('');
  const leave = async () => {
    if (!window.confirm(`チーム「${team.teamName}」を抜けますか？もう一度入るには招待コードが必要です。`)) return;
    setError('');
    try {
      await removeMember(team.teamId, team.userId);
      onLeft();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <section className={section}>
      <h2 className="font-bold">チームを抜ける</h2>
      <p className="text-sm text-gray-600">抜けても、追加した写真はチームに残ります。</p>
      {error && <ErrorBox message={error} />}
      <Button variant="danger" onClick={() => void leave()} className="self-start">
        チームを抜ける
      </Button>
    </section>
  );
}
