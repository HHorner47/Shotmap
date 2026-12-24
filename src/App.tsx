import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { lastOpened } from './app/lastOpened';
import { Shell, type Tab } from './app/Shell';
import { SiteSelect } from './app/SiteSelect';
import { BrowsePlan, Search } from './features/browse';
import { AddPhotos, Inbox, PhotoEditor } from './features/capture';
import { SitesAndPlans } from './features/plans';
import { ReportScreen } from './features/report';
import { LoginScreen, TeamSettings, TeamStart, listMyTeams } from './features/team';
import { errorMessage, listSites, loadSiteData, readSupabaseEnv, signOut, watchSession, type SiteData } from './shared/db';
import type { Photo, Site, TeamContext } from './shared/types';
import { Button, ErrorBox, Loading, useAsync, type AsyncState } from './shared/ui';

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

type TabId = 'plan' | 'add' | 'inbox' | 'search' | 'report' | 'setup' | 'team';

/** 現場のデータ（図面、地点、写真）を使う画面 */
const SITE_TABS: readonly TabId[] = ['plan', 'add', 'inbox', 'search', 'report'];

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

  // 現場のデータは、タブを切り替えても持ち続け、写真の画面を開くたびに読み込み直す
  const siteData = useAsync(() => (site ? loadSiteData(site.id) : Promise.resolve(null)), site?.id ?? '');
  const unsorted = siteData.state.status === 'ok' ? (siteData.state.data?.photos.filter((p) => !p.shot_point_id).length ?? 0) : 0;

  const [tab, setTab] = useState<TabId>(() => (lastOpened.siteId() ? 'plan' : 'setup'));
  const tabs: Tab<TabId>[] = [
    { id: 'plan', label: '図面' },
    { id: 'add', label: '写真を追加' },
    { id: 'inbox', label: '未分類', badge: unsorted },
    { id: 'search', label: '探す' },
    { id: 'report', label: '報告書' },
    { id: 'setup', label: '現場と図面' },
    { id: 'team', label: 'チーム' },
  ];
  const needsSite = SITE_TABS.includes(tab);
  const selectTab = (id: TabId) => {
    setTab(id);
    if (SITE_TABS.includes(id)) siteData.reload();
  };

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
      onSelectTab={selectTab}
    >
      {signOutError && <ErrorBox message={signOutError} />}
      {sitesQuery.state.status === 'error' && <ErrorBox message={sitesQuery.state.message} onRetry={sitesQuery.reload} />}
      {sitesQuery.state.status === 'loading' && tab !== 'team' && <Loading />}
      {sitesQuery.state.status === 'ok' && needsSite && !site && (
        <div className="p-4">
          <ErrorBox message="現場がありません。「現場と図面」で現場を追加してください。" />
        </div>
      )}
      {needsSite && site && (
        <SiteScreens tab={tab} site={site} team={team} state={siteData.state} reload={siteData.reload} />
      )}
      {tab === 'setup' && sitesQuery.state.status === 'ok' && (
        <SitesAndPlans
          teamId={team.teamId}
          sites={sites}
          site={site}
          onSitesChanged={onSitesChanged}
          onPlansChanged={siteData.reload}
        />
      )}
      {tab === 'team' && <TeamSettings team={team} onChanged={onTeamsChanged} onLeft={onTeamsChanged} />}
    </Shell>
  );
}

/** 写真の画面。現場のデータを渡し、写真の編集はどの画面から開いても同じものを使う */
function SiteScreens({
  tab,
  site,
  team,
  state,
  reload,
}: {
  tab: TabId;
  site: Site;
  team: TeamContext;
  state: AsyncState<SiteData | null>;
  reload: () => void;
}) {
  const [editing, setEditing] = useState<Photo | null>(null);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    return (
      <div className="p-4">
        <ErrorBox message={state.message} onRetry={reload} />
      </div>
    );
  }
  const data = state.data;
  if (!data) return <Loading />;

  return (
    <>
      {tab === 'plan' && <BrowsePlan data={data} onEditPhoto={setEditing} />}
      {tab === 'search' && <Search data={data} onEditPhoto={setEditing} />}
      {tab === 'report' && (
        <ReportScreen siteId={site.id} siteName={site.name} data={data} displayName={team.displayName} onPhotosChanged={reload} />
      )}
      {tab === 'add' && <AddPhotos siteId={site.id} data={data} displayName={team.displayName} onSaved={reload} />}
      {tab === 'inbox' && <Inbox siteId={site.id} data={data} displayName={team.displayName} onSaved={reload} />}
      {editing && (
        <PhotoEditor
          key={editing.id}
          siteId={site.id}
          data={data}
          target={{ kind: 'existing', photo: editing }}
          displayName={team.displayName}
          title="写真を編集"
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
          onDeleted={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </>
  );
}
