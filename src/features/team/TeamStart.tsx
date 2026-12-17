import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../shared/db';
import { Button, ErrorBox, TextField } from '../../shared/ui';
import { createTeam, joinTeam } from './api';
import { check, displayNameSchema, inviteCodeSchema, teamNameSchema } from './schema';

// チームを作るか、招待コードで入る。どちらも、チーム内での自分の表示名を一緒に決める

export function TeamStart({ onJoined, onCancel }: { onJoined: (teamId: string) => void; onCancel?: () => void }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">チームに入る</h1>
          <p className="mt-1 text-sm text-gray-600">現場のデータは、同じチームの人だけが見られます。</p>
        </div>
        {onCancel && <Button onClick={onCancel}>もどる</Button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <JoinForm onJoined={onJoined} />
        <CreateForm onJoined={onJoined} />
      </div>
    </div>
  );
}

function JoinForm({ onJoined }: { onJoined: (teamId: string) => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const invite = check(inviteCodeSchema, code);
    if (!invite.ok) return setError(invite.message);
    const member = check(displayNameSchema, name);
    if (!member.ok) return setError(member.message);
    setBusy(true);
    try {
      onJoined(await joinTeam(invite.value, member.value));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="font-bold">招待コードで入る</h2>
      <TextField
        label="招待コード"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint="チームのownerから受け取ったコード"
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />
      <TextField
        label="チームでの表示名"
        autoComplete="name"
        hint="撮影者の名前として写真に入ります"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {error && <ErrorBox message={error} />}
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? '確認中…' : 'チームに入る'}
      </Button>
    </form>
  );
}

function CreateForm({ onJoined }: { onJoined: (teamId: string) => void }) {
  const [teamName, setTeamName] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const team = check(teamNameSchema, teamName);
    if (!team.ok) return setError(team.message);
    const member = check(displayNameSchema, name);
    if (!member.ok) return setError(member.message);
    setBusy(true);
    try {
      onJoined(await createTeam(team.value, member.value));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="font-bold">新しいチームを作る</h2>
      <TextField label="チーム名" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
      <TextField
        label="チームでの表示名"
        autoComplete="name"
        hint="作った人がownerになります"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {error && <ErrorBox message={error} />}
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? '作成中…' : 'チームを作る'}
      </Button>
    </form>
  );
}
