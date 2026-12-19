/** タップした要素から、地点の id を取り出す（Pin に付けた data-pt） */
export function pinIdOf(target: Element | null): string | null {
  return target?.closest('[data-pt]')?.getAttribute('data-pt') ?? null;
}
