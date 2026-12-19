// 報告書の並び順の計算（Reactにも描画にも依存しない部分）

/** i 番目を delta だけ動かした新しい並び。端を越えるときはそのまま */
export function moveItem<T>(list: readonly T[], index: number, delta: number): T[] {
  const to = index + delta;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * 並べ替えで position が変わる行だけを返す。0から順に振り直す。
 * 変わる行は1回の upsert でまとめて送る（1行ずつだと番号が重なって失敗する: spec.md 8章）
 */
export function changedPositions(
  current: readonly { photo_id: string; position: number }[],
  orderedPhotoIds: readonly string[],
): { photo_id: string; position: number }[] {
  const before = new Map(current.map((r) => [r.photo_id, r.position]));
  return orderedPhotoIds.flatMap((photo_id, position) => (before.get(photo_id) === position ? [] : [{ photo_id, position }]));
}

/** 2枚ずつのページに分ける */
export function paginate<T>(items: readonly T[], perPage = 2): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages;
}

/** measure で測りながら、maxWidth に収まるよう1文字ずつ折り返す（日本語は単語の区切りがないため） */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number, maxLines = Infinity): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const ch of paragraph) {
      if (line && measure(line + ch) > maxWidth) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
    lines.push(line);
  }
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, -1)}…`;
  return kept;
}

/** ファイル名に使えない文字を除く */
export function safeFileName(name: string): string {
  const printable = [...name].filter((ch) => ch.charCodeAt(0) >= 0x20).join('');
  return printable.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').trim() || '報告書';
}
