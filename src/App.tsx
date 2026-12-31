import type { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { lastOpened } from './app/lastOpened';
import { Shell, type MenuItem } from './app/Shell';
import { useView } from './app/useView';
import { SiteHome } from './features/browse';
import { AddPhotos, PhotoEditor, PlacePhotos } from './features/capture';
import { PlanWizard, SiteList, SitesAndPlans } from './features/plans';
import { ReportScreen } from './features/report';
import { LoginScreen, TeamSettings, TeamStart, listMyTeams } from './features/team';
import { errorMessage, listSites, loadSiteData, readSupabaseEnv, signOut, watchSession, type SiteData } from './shared/db';
import type { Photo, Site, TeamContext } from './shared/types';
import { Button, ErrorBox, Loading, useAsync, type AsyncState } from './shared/ui';

// 画面全体の組み立て。features/ どうしは直接importできないので、ここでつなぐ（AGENTS.md 5章）
// ログイン → チームを選ぶ → 現場の画面（図面と写真）、の順に進む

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
  const { view, open } = useView();
  const sites = sitesQuery.state.status === 'ok' ? sitesQuery.state.data : [];
  // 前に開いた現場がなければ、勝手に選ばずに一覧を出す
  const site = sites.find((s) => s.id === siteId) ?? null;
  const openSite = (id: string) => {
    lastOpened.setSiteId(id);
    setSiteId(id);
    open('home');
  };

  const siteData = useAsync(() => (site ? loadSiteData(site.id) : Promise.resolve(null)), site?.id ?? '');
  const goHome = () => {
    open('home');
    siteData.reload();
  };

  const menu: MenuItem[] = [
    ...(site ? [{ label: '図面と現場の設定', onSelect: () => open('setup') }] : []),
    { label: 'メンバーと招待', onSelect: () => open('team') },
    { label: 'チームを追加', onSelect: onAddTeam },
    { label: 'ログアウト', onSelect: onSignOut },
  ];
  const onTeam = view === 'team';
  const onSites = !onTeam && (view === 'sites' || !site);
  const onHome = !onTeam && !onSites && view === 'home';
  const title = onTeam ? 'メンバーと招待' : onSites ? '撮影地点マップ' : view === 'report' ? '報告書' : view === 'setup' ? '図面と現場の設定' : (site?.name ?? '');

  return (
    <Shell
      title={title}
      onBack={onTeam || (!onHome && site) ? goHome : undefined}
      onOpenSites={onHome ? () => open('sites') : undefined}
      onOpenReport={onHome ? () => open('report') : undefined}
      team={team}
      teams={teams}
      onSwitchTeam={(id) => {
        open('home');
        onSwitchTeam(id);
      }}
      menu={menu}
    >
      {signOutError && <ErrorBox message={signOutError} />}
      {onTeam ? (
        <TeamSettings team={team} onChanged={onTeamsChanged} onLeft={onTeamsChanged} />
      ) : sitesQuery.state.status === 'error' ? (
        <div className="p-4">
          <ErrorBox message={sitesQuery.state.message} onRetry={sitesQuery.reload} />
        </div>
      ) : sitesQuery.state.status === 'loading' ? (
        <Loading />
      ) : onSites || !site ? (
        <SiteList
          teamId={team.teamId}
          sites={sites}
          onOpen={openSite}
          onCreated={(id) => {
            openSite(id);
            sitesQuery.reload();
          }}
        />
      ) : view === 'setup' ? (
        <SitesAndPlans site={site} onSitesChanged={sitesQuery.reload} onPlansChanged={siteData.reload} />
      ) : (
        <SiteScreens key={site.id} report={view === 'report'} site={site} team={team} state={siteData.state} reload={siteData.reload} />
      )}
    </Shell>
  );
}

/** 現場の画面と報告書。写真の編集と図面の追加は、現場の画面の上に重ねて出す */
function SiteScreens({
  report,
  site,
  team,
  state,
  reload,
}: {
  report: boolean;
  site: Site;
  team: TeamContext;
  state: AsyncState<SiteData | null>;
  reload: () => void;
}) {
  const [editing, setEditing] = useState<Photo | null>(null);
  const [placing, setPlacing] = useState(false);
  const [addingPlan, setAddingPlan] = useState(false);
  const [photoFirst, setPhotoFirst] = useState(false);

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
  if (report) {
    return <ReportScreen siteId={site.id} siteName={site.name} data={data} displayName={team.displayName} onPhotosChanged={reload} />;
  }

  const closeEditor = () => {
    setEditing(null);
    reload();
  };
  // 何もない現場では、先に図面を追加してもらう。急ぐ人は、図面なしでも撮り始められる
  const started = photoFirst || data.plans.length > 0 || data.photos.length > 0;

  return (
    <>
      {/* 下に固定した「撮る」に、最後の写真が隠れないようにする */}
      <div className={started ? 'pb-40' : ''}>
        <SiteHome
          data={data}
          onEditPhoto={setEditing}
          onPlacePhotos={() => setPlacing(true)}
          onAddPlan={() => setAddingPlan(true)}
          onPhotoFirst={started ? undefined : () => setPhotoFirst(true)}
        />
      </div>
      {started && <AddPhotos siteId={site.id} data={data} displayName={team.displayName} onSaved={reload} />}
      {addingPlan && (
        <PlanWizard
          siteId={site.id}
          onClose={() => setAddingPlan(false)}
          onCreated={() => {
            setAddingPlan(false);
            reload();
          }}
        />
      )}
      {placing && (
        <PlacePhotos siteId={site.id} data={data} displayName={team.displayName} onSaved={reload} onClose={() => setPlacing(false)} />
      )}
      {editing && (
        <PhotoEditor
          key={editing.id}
          siteId={site.id}
          data={data}
          target={{ kind: 'existing', photo: editing }}
          displayName={team.displayName}
          title="写真を編集"
          onClose={() => setEditing(null)}
          onSaved={closeEditor}
          onDeleted={closeEditor}
        />
      )}
    </>
  );
}
