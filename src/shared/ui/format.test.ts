import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, fromLocalInput, toLocalInput } from './format';

describe('日時', () => {
  it('入力欄の値と行き来できる', () => {
    const iso = fromLocalInput('2026-12-14T09:12');
    expect(iso).not.toBeNull();
    expect(toLocalInput(iso ?? '')).toBe('2026-12-14T09:12');
    expect(formatDateTime(iso ?? '')).toBe('2026/12/14 09:12');
    expect(formatDate(iso ?? '')).toBe('2026/12/14');
  });

  it('読めない値は空や null にする', () => {
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('昨日')).toBeNull();
    expect(formatDateTime('broken')).toBe('');
  });
});
