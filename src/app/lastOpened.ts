// 最後に開いたチームや現場を、この端末だけに覚えておく。
// 消えても困らない端末ごとの設定なので、ローカルストレージに置いてよい（AGENTS.md 6章）

const KEY = 'shotmap.lastOpened.v1';

type Saved = { teamId?: string; siteId?: string };

function read(): Saved {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (typeof value !== 'object' || value === null) return {};
    const saved: Saved = {};
    if ('teamId' in value && typeof value.teamId === 'string') saved.teamId = value.teamId;
    if ('siteId' in value && typeof value.siteId === 'string') saved.siteId = value.siteId;
    return saved;
  } catch {
    return {};
  }
}

function write(patch: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch }));
  } catch {
    // 保存できなくても困らない（プライベートブラウズなど）
  }
}

export const lastOpened = {
  teamId: () => read().teamId ?? null,
  siteId: () => read().siteId ?? null,
  setTeamId: (teamId: string) => write({ teamId }),
  setSiteId: (siteId: string) => write({ siteId }),
};
