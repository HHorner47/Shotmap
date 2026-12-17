import type { ReactNode } from 'react';
import type { TeamContext } from '../shared/types';
import { Button } from '../shared/ui';

// 画面の枠。上にチームの切り替えとログアウト、その下にタブを並べる

export type Tab<Id extends string> = { id: Id; label: string; badge?: number };

const ADD_TEAM = '__add__';

export function Shell<Id extends string>({
  team,
  teams,
  onSwitchTeam,
  onAddTeam,
  onSignOut,
  toolbar,
  tabs,
  current,
  onSelectTab,
  children,
}: {
  team: TeamContext;
  teams: TeamContext[];
  onSwitchTeam: (teamId: string) => void;
  onAddTeam: () => void;
  onSignOut: () => void;
  toolbar?: ReactNode;
  tabs: Tab<Id>[];
  current: Id;
  onSelectTab: (id: Id) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-gray-50 text-gray-900">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2">
          <span className="mr-auto min-w-0 truncate text-base font-bold">撮影地点マップ</span>
          <label className="sr-only" htmlFor="team-select">
            チーム
          </label>
          <select
            id="team-select"
            value={team.teamId}
            onChange={(e) => (e.target.value === ADD_TEAM ? onAddTeam() : onSwitchTeam(e.target.value))}
            className="min-h-11 w-32 min-w-0 rounded-lg border border-gray-300 bg-white px-2 text-sm sm:w-auto sm:max-w-xs"
          >
            {teams.map((t) => (
              <option key={t.teamId} value={t.teamId}>
                {t.teamName}
              </option>
            ))}
            <option value={ADD_TEAM}>＋ チームを追加</option>
          </select>
          <Button variant="ghost" className="shrink-0 px-2" onClick={onSignOut}>
            ログアウト
          </Button>
        </div>
        {toolbar && <div className="mx-auto max-w-7xl px-3 pb-2">{toolbar}</div>}
        {/* スマホでは4列に折り返し、横スクロールさせない（AGENTS.md 8章） */}
        <nav aria-label="画面の切り替え" className="mx-auto max-w-7xl px-1">
          <div role="tablist" className="grid grid-cols-4 sm:flex sm:flex-wrap">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={current === tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`min-h-11 border-b-2 px-1 text-sm font-semibold whitespace-nowrap sm:px-3 ${
                  current === tab.id ? 'border-red-600 text-red-700' : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
                {tab.badge ? (
                  <span className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs text-white">{tab.badge}</span>
                ) : null}
              </button>
            ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1">{children}</main>
    </div>
  );
}
