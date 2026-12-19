import { describe, expect, it } from 'vitest';
import { check, floorSchema, metersToMmSchema, northSchema, readCorners } from './schema';

describe('図面の入力', () => {
  it('m で入れた実寸を mm にする', () => {
    expect(check(metersToMmSchema, '12.5')).toEqual({ ok: true, value: 12500 });
    expect(check(metersToMmSchema, '-3')).toEqual({ ok: true, value: -3000 });
    expect(check(metersToMmSchema, '1,234.5')).toEqual({ ok: true, value: 1234500 });
  });

  it('数でない実寸は通さない', () => {
    expect(check(metersToMmSchema, 'abc').ok).toBe(false);
    expect(check(metersToMmSchema, '').ok).toBe(false);
  });

  it('方位は0以上360未満に直す', () => {
    expect(check(northSchema, '360')).toEqual({ ok: true, value: 0 });
    expect(check(northSchema, '-90')).toEqual({ ok: true, value: 270 });
    expect(check(northSchema, 'x').ok).toBe(false);
  });

  it('階は空にできない', () => {
    expect(check(floorSchema, ' ').ok).toBe(false);
    expect(check(floorSchema, '1F')).toEqual({ ok: true, value: '1F' });
  });

  it('DBの四隅を確かめて読む', () => {
    const corners = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(readCorners(corners)).toEqual(corners);
    expect(readCorners([{ x: 0, y: 0 }])).toBeNull();
    expect(readCorners('broken')).toBeNull();
  });
});
