import type { Site } from '../shared/types';

// 画面の上で現場を選ぶ。最後に選んだ現場は、この端末に覚えておく

export function SiteSelect({ sites, site, onSelect }: { sites: Site[]; site: Site | null; onSelect: (id: string) => void }) {
  if (sites.length === 0 || !site) return null;
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="shrink-0 font-semibold text-gray-600">現場</span>
      <select
        value={site.id}
        onChange={(e) => onSelect(e.target.value)}
        className="min-h-11 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2 text-base sm:w-auto"
      >
        {sites.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </label>
  );
}
