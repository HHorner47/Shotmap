import { describe, expect, it } from 'vitest';
import { fromLocalInput } from '../../shared/ui';
import { photoFileName, sanitizeFilePart } from './download';

// 端末の時刻で名前を付けるので、テストも端末の時刻で日時を作る
const takenAt = fromLocalInput('2026-12-14T09:12') ?? '';

describe('ダウンロードのファイル名', () => {
  it('撮影日時_地点名_向き.jpg', () => {
    expect(photoFileName({ taken_at: takenAt, direction_deg: 90 }, '事務室 中央')).toBe('20261214-0912_事務室中央_東.jpg');
  });

  it('未分類の写真は地点名を「未分類」にする', () => {
    expect(photoFileName({ taken_at: takenAt, direction_deg: 0 }, null)).toBe('20261214-0912_未分類_北.jpg');
  });

  it('向きがなければ「向き未設定」', () => {
    expect(photoFileName({ taken_at: takenAt, direction_deg: null }, 'X2-Y1')).toBe('20261214-0912_X2-Y1_向き未設定.jpg');
  });

  it('ファイル名に使えない文字を除く', () => {
    expect(sanitizeFilePart('A/B:C*?"<>| D')).toBe('ABCD');
    expect(sanitizeFilePart('..隠し..')).toBe('隠し');
    expect(photoFileName({ taken_at: takenAt, direction_deg: 180 }, '///')).toBe('20261214-0912_地点名なし_南.jpg');
  });
});
