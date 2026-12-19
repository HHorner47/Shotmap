import { describe, expect, it } from 'vitest';
import { changedPositions, moveItem, paginate, safeFileName, wrapLines } from './order';

describe('並べ替え', () => {
  it('上下に動かす', () => {
    expect(moveItem(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  });

  it('端を越えるときは変えない', () => {
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });

  it('position が変わる行だけを、0から振り直して返す', () => {
    const current = [
      { photo_id: 'a', position: 0 },
      { photo_id: 'b', position: 1 },
      { photo_id: 'c', position: 2 },
    ];
    expect(changedPositions(current, ['a', 'c', 'b'])).toEqual([
      { photo_id: 'c', position: 1 },
      { photo_id: 'b', position: 2 },
    ]);
    expect(changedPositions(current, ['a', 'b', 'c'])).toEqual([]);
  });

  it('外した後の番号の空きも詰める', () => {
    const current = [
      { photo_id: 'a', position: 0 },
      { photo_id: 'c', position: 2 },
    ];
    expect(changedPositions(current, ['a', 'c'])).toEqual([{ photo_id: 'c', position: 1 }]);
  });
});

describe('PDFの組み立て', () => {
  it('2枚ずつのページに分ける', () => {
    expect(paginate([1, 2, 3, 4, 5])).toEqual([[1, 2], [3, 4], [5]]);
    expect(paginate([])).toEqual([]);
  });

  it('幅に収まるよう折り返し、行数を超えたら…で切る', () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapLines('あいうえおかきくけこ', 40, measure)).toEqual(['あいうえ', 'おかきく', 'けこ']);
    expect(wrapLines('あいうえおかきくけこ', 40, measure, 2)).toEqual(['あいうえ', 'おかき…']);
    expect(wrapLines('一行目\n二行目', 100, measure)).toEqual(['一行目', '二行目']);
  });

  it('ファイル名に使えない文字を除く', () => {
    expect(safeFileName('配筋検査 報告書/12月')).toBe('配筋検査_報告書12月');
    expect(safeFileName('???')).toBe('報告書');
  });
});
