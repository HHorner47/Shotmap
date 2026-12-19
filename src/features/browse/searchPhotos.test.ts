import { describe, expect, it } from 'vitest';
import type { SiteData } from '../../shared/db';
import type { Photo, Plan, ShotPoint } from '../../shared/types';
import { emptyQuery, floorsOf, searchPhotos } from './searchPhotos';

const plan = (id: string, name: string, floor: string): Plan => ({
  id,
  site_id: 's',
  name,
  floor,
  original_image_path: '',
  image_path: '',
  width: 1000,
  height: 700,
  corners: [],
  cal_a_x: null,
  cal_a_y: null,
  cal_a_x_mm: null,
  cal_a_y_mm: null,
  cal_b_x: null,
  cal_b_y: null,
  cal_b_x_mm: null,
  cal_b_y_mm: null,
  north_deg: 0,
  created_at: '',
  updated_at: '',
});

const point = (id: string, planId: string, name: string): ShotPoint => ({
  id,
  site_id: 's',
  plan_id: planId,
  name,
  x: 1,
  y: 1,
  planned: true,
  created_at: '',
  updated_at: '',
});

const photo = (id: string, pointId: string | null, takenAt: string, extra: Partial<Photo> = {}): Photo => ({
  id,
  site_id: 's',
  shot_point_id: pointId,
  image_path: '',
  thumb_path: '',
  direction_deg: null,
  direction_source: null,
  taken_at: takenAt,
  photographer: '',
  label: null,
  memo: '',
  created_at: '',
  updated_at: '',
  ...extra,
});

// 日付の境目がずれないよう、日本時間の昼の時刻を使う
const data: SiteData = {
  plans: [plan('p1', '配筋図', '1F'), plan('p2', '配筋図', '2F'), plan('p3', '設備図', '1F')],
  points: [point('a', 'p1', 'X2-Y1 柱脚'), point('b', 'p2', '執務室A スラブ'), point('c', 'p3', '機械室 配管')],
  photos: [
    photo('1', 'a', '2026-12-14T03:00:00Z', { label: '配筋検査', memo: 'Ｄ１３ @200 かぶり厚', photographer: '佐藤' }),
    photo('2', 'b', '2026-12-13T03:00:00Z', { label: '配筋検査', memo: '上端筋', photographer: '鈴木' }),
    photo('3', 'c', '2026-12-15T03:00:00Z', { label: '設備', memo: 'スリーブ位置', photographer: '鈴木' }),
    photo('4', null, '2026-12-14T04:00:00Z', { label: '是正', memo: '通話中に撮影', photographer: '田中' }),
  ],
};

const ids = (q: Partial<typeof emptyQuery>) => searchPhotos(data, { ...emptyQuery, ...q }).map((h) => h.photo.id);

describe('写真の検索', () => {
  it('条件がなければ全部を新しい順に', () => {
    expect(ids({})).toEqual(['3', '4', '1', '2']);
  });

  it('キーワードはメモ、撮影者、地点名、図面名に当たる', () => {
    expect(ids({ keyword: '鈴木' })).toEqual(['3', '2']);
    expect(ids({ keyword: '柱脚' })).toEqual(['1']);
    expect(ids({ keyword: '設備図' })).toEqual(['3']);
    expect(ids({ keyword: '未分類' })).toEqual(['4']);
  });

  it('全角・半角、大文字・小文字を区別しない', () => {
    expect(ids({ keyword: 'd13' })).toEqual(['1']);
  });

  it('空白で区切ると、すべてを含むもの', () => {
    expect(ids({ keyword: '鈴木 上端' })).toEqual(['2']);
    expect(ids({ keyword: '鈴木 柱脚' })).toEqual([]);
  });

  it('階で絞る。未分類の写真は階がないので出ない', () => {
    expect(ids({ floor: '1F' })).toEqual(['3', '1']);
    expect(ids({ floor: '2F' })).toEqual(['2']);
  });

  it('ラベルで絞る', () => {
    expect(ids({ label: '配筋検査' })).toEqual(['1', '2']);
  });

  it('撮影日の範囲で絞る（両端を含む）', () => {
    expect(ids({ from: '2026-12-14', to: '2026-12-14' })).toEqual(['4', '1']);
    expect(ids({ from: '2026-12-15' })).toEqual(['3']);
    expect(ids({ to: '2026-12-13' })).toEqual(['2']);
  });

  it('条件を組み合わせる', () => {
    expect(ids({ floor: '1F', label: '配筋検査', keyword: 'かぶり' })).toEqual(['1']);
  });

  it('階の選択肢は重ならない', () => {
    expect(floorsOf(data)).toEqual(['1F', '2F']);
  });
});
