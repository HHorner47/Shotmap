import { describe, expect, it } from 'vitest';
import type { SiteData } from '../../shared/db';
import type { PlanRoom } from '../../shared/db/rooms';
import type { Photo, Plan, ShotPoint } from '../../shared/types';
import { groupByDay, groupByPlace } from './groupPhotos';

const stamp = { created_at: '', updated_at: '' };

const plan = (id: string): Plan => ({
  id,
  site_id: 's',
  name: id,
  floor: '1F',
  original_image_path: '',
  image_path: `${id}.jpg`,
  width: 100,
  height: 100,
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
  ...stamp,
});

const point = (id: string, planId: string, x: number, y: number): ShotPoint => ({
  id,
  site_id: 's',
  plan_id: planId,
  name: id,
  x,
  y,
  planned: true,
  ...stamp,
});

const photo = (id: string, pointId: string | null, takenAt = '2026-12-14T03:00:00Z'): Photo => ({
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
  ...stamp,
});

const square = (id: string, left: number, right: number, imagePath = 'p1.jpg'): PlanRoom => ({
  id,
  site_id: 's',
  plan_id: 'p1',
  plan_image_path: imagePath,
  name: id,
  range_revision: 1,
  vertices: [
    { x: left, y: 0 },
    { x: right, y: 0 },
    { x: right, y: 50 },
    { x: left, y: 50 },
  ],
  ...stamp,
});

const data: SiteData = {
  plans: [plan('p1'), plan('p2')],
  points: [point('a', 'p1', 10, 10), point('b', 'p1', 20, 20), point('edge', 'p1', 50, 10), point('out', 'p1', 10, 90), point('c', 'p2', 10, 10)],
  photos: [photo('1', 'a'), photo('2', null), photo('3', 'c'), photo('4', 'b'), photo('5', 'edge'), photo('6', 'out')],
};

const summary = (rooms: PlanRoom[], photos = data.photos) =>
  groupByPlace(photos, data, rooms).map((g) => [g.kind, g.title, g.photos.map((p) => p.id).join()]);

describe('groupByPlace', () => {
  it('部屋がなければ地点ごとにまとめ、場所が未定の写真を先頭に出す', () => {
    expect(summary([])).toEqual([
      ['unplaced', '場所が未定', '2'],
      ['point', 'a', '1'],
      ['point', 'b', '4'],
      ['point', 'edge', '5'],
      ['point', 'out', '6'],
      ['point', 'c', '3'],
    ]);
  });

  it('部屋があれば部屋ごとにまとめ、部屋の外は地点ごと、境界は別に出す', () => {
    expect(summary([square('会議室', 0, 50), square('倉庫', 50, 100)])).toEqual([
      ['unplaced', '場所が未定', '2'],
      ['room', '会議室', '1,4'],
      ['boundary', '部屋の境界・要確認', '5'],
      ['point', 'out', '6'],
      ['point', 'c', '3'],
    ]);
  });

  it('四隅をやり直す前の部屋は使わない', () => {
    expect(summary([square('会議室', 0, 50, 'old.jpg')])).toEqual(summary([]));
  });

  it('どの写真も、ちょうど1つのまとまりに入る', () => {
    const ids = groupByPlace(data.photos, data, [square('会議室', 0, 50), square('倉庫', 50, 100)]).flatMap((g) => g.photos.map((p) => p.id));
    expect(ids.sort()).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('写真がなければ何も出さない', () => {
    expect(summary([square('会議室', 0, 50)], [])).toEqual([]);
  });
});

describe('groupByDay', () => {
  it('撮影日ごとにまとめ、渡した順番を保つ', () => {
    const photos = [photo('1', null, '2026-12-15T03:00:00Z'), photo('2', 'a', '2026-12-14T04:00:00Z'), photo('3', 'a', '2026-12-14T03:00:00Z')];
    expect(groupByDay(photos).map((g) => [g.title, g.photos.map((p) => p.id).join()])).toEqual([
      ['2026/12/15', '1'],
      ['2026/12/14', '2,3'],
    ]);
  });
});
