import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { TeamContext } from '../shared/types';
import { Button } from '../shared/ui';

// 画面の枠。上に、現場の名前（押すと現場の一覧）か「戻る」と画面の名前、報告書、メニューを並べる

export type MenuItem = { label: string; onSelect: () => void };

export function Shell({
  title,
  onBack,
  onOpenSites,
  onOpenReport,
  team,
  teams,
  onSwitchTeam,
  menu,
  children,
}: {
  title: string;
  /** 渡したときは、現場の名前の代わりに「戻る」を出す */
  onBack?: () => void;
  /** 渡したときは、名前を押すと現場の一覧を開く */
  onOpenSites?: () => void;
  onOpenReport?: () => void;
  team: TeamContext;
  teams: TeamContext[];
  onSwitchTeam: (teamId: string) => void;
  menu: MenuItem[];
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-gray-50 text-gray-900">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-1 px-2 py-2">
          {onBack && (
            <Button variant="ghost" className="shrink-0 px-2" onClick={onBack}>
              ‹ 戻る
            </Button>
          )}
          {onOpenSites ? (
            <button
              type="button"
              onClick={onOpenSites}
              aria-label={`現場「${title}」。押すと現場を切り替えます`}
              className="mr-auto flex min-h-11 min-w-0 items-center gap-1 rounded-lg px-2 text-base font-bold hover:bg-gray-100"
            >
              <span className="truncate">{title}</span>
              <span aria-hidden className="shrink-0 text-xs text-gray-500">
                ▼
              </span>
            </button>
          ) : (
            <span className="mr-auto min-w-0 truncate px-2 text-base font-bold">{title}</span>
          )}
          {onOpenReport && (
            <Button className="shrink-0" onClick={onOpenReport}>
              報告書
            </Button>
          )}
          <Menu team={team} teams={teams} onSwitchTeam={onSwitchTeam} items={menu} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1">{children}</main>
    </div>
  );
}

const menuItem = 'flex min-h-11 w-full items-center px-4 text-left text-sm hover:bg-gray-100';

function Menu({
  team,
  teams,
  onSwitchTeam,
  items,
}: {
  team: TeamContext;
  teams: TeamContext[];
  onSwitchTeam: (teamId: string) => void;
  items: MenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // 外を押すか、Escで閉じる
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0">
      <Button variant="ghost" className="px-3" aria-expanded={open} onClick={() => setOpen(!open)}>
        メニュー
      </Button>
      {open && (
        <div className="absolute right-0 mt-1 max-h-[80dvh] w-64 overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-lg">
          <p className="px-4 pt-2 pb-1 text-xs text-gray-500">チーム: {team.teamName}</p>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className={menuItem}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
          {teams.length > 1 && (
            <>
              <p className="mt-1 border-t border-gray-100 px-4 pt-3 pb-1 text-xs text-gray-500">チームを切り替える</p>
              {teams
                .filter((t) => t.teamId !== team.teamId)
                .map((t) => (
                  <button key={t.teamId} type="button" className={menuItem} onClick={() => onSwitchTeam(t.teamId)}>
                    <span className="truncate">{t.teamName}</span>
                  </button>
                ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
