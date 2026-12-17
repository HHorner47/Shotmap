import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { lastOpened } from './app/lastOpened';
import { Shell, type Tab } from './app/Shell';
import { SiteSelect } from './app/SiteSelect';
import { SitesAndPlans } from './features/plans';
import { LoginScreen, TeamSettings, TeamStart, listMyTeams } from './features/team';
import { errorMessage, listSites, readSupabaseEnv, signOut, watchSession } from './shared/db';
import type { TeamContext } from './shared/types';
import { Button, ErrorBox, Loading, useAsync } from './shared/ui';

// 画面全体の組み立て。features/ どうしは直接importできないので、ここでつなぐ（AGENTS.md 5章）
// ログイン → チームを選ぶ → 各機能の画面、の順に進む

export function App() {
  const env = readSupabaseEnv(import.meta.env);
  if (!env.ok) return <SetupNeeded message={env.message} />;
  return <SessionGate />;
}

function SetupNeeded({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-lg p-6">
      <h1 className="mb-3 text-xl font-bold">撮影地点マップ</h1>
      <ErrorBox message={`Supabaseの設定がありません: ${message}`} />
      <p className="mt-3 text-sm text-gray-600">
        .env.example を写して .env を作り、値を入れてから開発サーバーを起動し直してください。
      </p>
    </main>
  );
}

function SessionGate() {
  // undefined = まだ確認中、null = ログインしていない
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => watchSession(setSession), []);

  if (session === undefined) return <Loading />;
  if (!session) return <LoginScreen />;
  return <TeamGate key={session.user.id} userId={session.user.id} />;
}

function useSignOut() {
  const [error, setError] = useState('');
  const run = () => {
    setError('');
    signOut().catch((e: unknown) => setError(errorMessage(e)));
  };
  return { error, run };
}

function TeamGate({ userId }: { userId: string }) {
  const { state, reload } = useAsync(() => listMyTeams(userId), userId);
  const [teamId, setTeamId] = useState<string | null>(() => lastOpened.teamId());
  const [adding, setAdding] = useState(false);
  const logout = useSignOut();

  const choose = (id: string) => {
    lastOpened.setTeamId(id);
    setTeamId(id);
  };

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    return (
      <main className="mx-auto max-w-lg p-6">
        <ErrorBox message={state.message} onRetry={reload} />
      </main>
    );
  }

  const teams = state.data;
  if (teams.length === 0 || adding) {
    return (
      <div className="min-h-dvh bg-gray-50">
        <div className="flex justify-end p-2">
          <Button variant="ghost" onClick={logout.run}>
            ログアウト
          </Button>
        </div>
        {logout.error && <ErrorBox message={logout.error} />}
        <TeamStart
          onJoined={(id) => {
            choose(id);
            setAdding(false);
            reload();
          }}
          onCancel={teams.length > 0 ? () => setAdding(false) : undefined}
        />
      </div>
    );
  }

  const team = teams.find((t) => t.teamId === teamId) ?? teams[0];
  return (
    <Workspace
      key={team.teamId}
      team={team}
      teams={teams}
      onSwitchTeam={choose}
      onAddTeam={() => setAdding(true)}
      onTeamsChanged={reload}
      onSignOut={logout.run}
      signOutError={logout.error}
    />
  );
}

type TabId = 'setup' | 'team';

function Workspace({
  team,
  teams,
  onSwitchTeam,
  onAddTeam,
  onTeamsChanged,
  onSignOut,
  signOutError,
}: {
  team: TeamContext;
  teams: TeamContext[];
  onSwitchTeam: (teamId: string) => void;
  onAddTeam: () => void;
  onTeamsChanged: () => void;
  onSignOut: () => void;
  signOutError: string;
}) {
  const sitesQuery = useAsync(() => listSites(team.teamId), team.teamId);
  const [siteId, setSiteId] = useState<string | null>(() => lastOpened.siteId());
  const sites = sitesQuery.state.status === 'ok' ? sitesQuery.state.data : [];
  const site = sites.find((s) => s.id === siteId) ?? sites[0] ?? null;
  const chooseSite = (id: string) => {
    lastOpened.setSiteId(id);
    setSiteId(id);
  };
  const onSitesChanged = (select?: string) => {
    if (select) chooseSite(select);
    sitesQuery.reload();
  };

  const [tab, setTab] = useState<TabId>('setup');
  const tabs: Tab<TabId>[] = [
    { id: 'setup', label: '現場と図面' },
    { id: 'team', label: 'チーム' },
  ];

  return (
    <Shell
      team={team}
      teams={teams}
      onSwitchTeam={onSwitchTeam}
      onAddTeam={onAddTeam}
      onSignOut={onSignOut}
      toolbar={<SiteSelect sites={sites} site={site} onSelect={chooseSite} />}
      tabs={tabs}
      current={tab}
      onSelectTab={setTab}
    >
      {signOutError && <ErrorBox message={signOutError} />}
      {sitesQuery.state.status === 'error' && <ErrorBox message={sitesQuery.state.message} onRetry={sitesQuery.reload} />}
      {tab === 'setup' &&
        (sitesQuery.state.status === 'loading' ? (
          <Loading />
        ) : (
          <SitesAndPlans teamId={team.teamId} sites={sites} site={site} onSitesChanged={onSitesChanged} />
        ))}
      {tab === 'team' && <TeamSettings team={team} onChanged={onTeamsChanged} onLeft={onTeamsChanged} />}
    </Shell>
  );
}
