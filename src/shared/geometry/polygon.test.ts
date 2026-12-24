import { describe, expect, it } from 'vitest';
import { GeometryError } from './homography';
import type { Point } from './point';
import {
  checkPolygon,
  classifyPointInPolygon,
  hasSelfIntersection,
  polygonArea,
  polygonsOverlap,
  type PointInPolygonResult,
} from './polygon';

const p = (x: number, y: number): Point => ({ x, y });
const rect = (left: number, top: number, right: number, bottom: number) =>
  [p(left, top), p(right, top), p(right, bottom), p(left, bottom)];
const square = rect(0, 0, 10, 10);
const triangle = [p(0, 0), p(10, 0), p(0, 10)];
// spec.mdの例。80×30の上部と40×40の下部を合わせた形。
const lShape = [p(10, 10), p(90, 10), p(90, 40), p(50, 40), p(50, 80), p(10, 80)];
const splitEdge = [p(0, 0), p(4, 0), p(10, 0), p(10, 10), p(0, 10)];
const rotate = (v: readonly Point[]) => [...v.slice(1), v[0]];
const reversed = (v: readonly Point[]) => [...v].reverse();

describe('面積と正常な範囲', () => {
  it.each<[string, Point[], number]>([
    ['長方形', rect(0, 0, 100, 50), 5000],
    ['三角形', triangle, 50],
    ['L字型', lShape, 4000],
    ['一直線上に中間点がある辺', splitEdge, 100],
    ['小数の三角形', [p(0.1, 0.2), p(0.4, 0.2), p(0.1, 0.6)], 0.06],
    ['非常に小さい正方形', rect(0, 0, 1e-12, 1e-12), 1e-24],
    ['原点から離れた微小な正方形', rect(90, 90, 90.00000001, 90.00000001), 1e-16],
    ['最小の正のnumberで表せる面積', rect(0, 0, 1, Number.MIN_VALUE), Number.MIN_VALUE],
  ])('%sは順序に関係なく正しい面積になる', (_, vertices, expected) => {
    for (const ring of [vertices, reversed(vertices), rotate(vertices)]) {
      expect(() => checkPolygon(ring, 100, 100)).not.toThrow();
      expect(hasSelfIntersection(ring)).toBe(false);
      expect(polygonArea(ring)).toBe(expected);
    }
  });

  it('面積がnumberの表現範囲を下回っても0とは判定しない', () => {
    const tiny = rect(0, 0, 1e-200, 1e-200);
    expect(() => checkPolygon(tiny, 1, 1)).not.toThrow();
    expect(() => polygonArea(tiny)).toThrow(GeometryError);
    expect(polygonsOverlap(tiny, tiny)).toBe(true);
  });

  it('画像の右端・下端を含む', () => {
    expect(() => checkPolygon(square, 10, 10)).not.toThrow();
  });
});

describe('不正な頂点と辺', () => {
  it.each([0, 1, 2])('頂点が%i個なら拒否する', (count) => {
    const vertices = square.slice(0, count);
    expect(() => checkPolygon(vertices, 10, 10)).toThrow(GeometryError);
    expect(() => polygonArea(vertices)).toThrow(GeometryError);
    expect(() => hasSelfIntersection(vertices)).toThrow(GeometryError);
    expect(() => classifyPointInPolygon(p(1, 1), vertices)).toThrow(GeometryError);
    expect(() => polygonsOverlap(square, vertices)).toThrow(GeometryError);
  });

  it.each([NaN, Infinity, -Infinity])('非有限の座標 %s を全関数で拒否する', (bad) => {
    const vertices = [p(0, bad), ...triangle];
    expect(() => checkPolygon(vertices, 10, 10)).toThrow(GeometryError);
    expect(() => polygonArea(vertices)).toThrow(GeometryError);
    expect(() => hasSelfIntersection(vertices)).toThrow(GeometryError);
    expect(() => classifyPointInPolygon(p(bad, 0), square)).toThrow(GeometryError);
    expect(() => classifyPointInPolygon(p(1, 1), vertices)).toThrow(GeometryError);
    expect(() => polygonsOverlap(vertices, square)).toThrow(GeometryError);
  });

  it.each([p(-1e-12, 0), p(0, -1e-12), p(10.00001, 0), p(0, 10.00001)])(
    '範囲外の頂点 ($x, $y) を端に寄せず拒否する', (point) => {
      expect(() => checkPolygon([point, p(2, 1), p(1, 2)], 10, 10)).toThrow(GeometryError);
    },
  );

  it.each([0, -1, NaN, Infinity])('不正な画像の寸法 %s を拒否する', (size) => {
    expect(() => checkPolygon(square, size, 10)).toThrow(GeometryError);
    expect(() => checkPolygon(square, 10, size)).toThrow(GeometryError);
  });

  it.each<[string, Point[]]>([
    ['先頭を末尾に追加', [...square, p(0, 0)]],
    ['連続する重複', [p(0, 0), ...square]],
    ['離れた重複', [...square, p(10, 0), p(1, 3)]],
  ])('%sを拒否する', (_, vertices) => {
    expect(() => checkPolygon(vertices, 10, 10)).toThrow(/重複/);
    expect(hasSelfIntersection(vertices)).toBe(true);
  });

  it('一直線上の小数座標は面積0として拒否する', () => {
    const line = [p(0.1, 0.3), p(0.2, 0.5), p(0.3, 0.7)];
    expect(polygonArea(line)).toBe(0);
    expect(() => checkPolygon(line, 1, 1)).toThrow(GeometryError);
  });

  it.each<[string, Point[]]>([
    ['蝶ネクタイ型', [p(0, 0), p(8, 8), p(0, 8), p(8, 0)]],
    ['上下の面積が異なる自己交差', [p(0, 0), p(8, 8), p(0, 8), p(4, 0)]],
    ['同一直線上の折り返し', [p(0, 0), p(8, 0), p(4, 0), p(4, 5), p(0, 5)]],
    ['閉じる辺と先頭の辺の折り返し', [p(0, 0), p(8, 0), p(8, 5), p(4, 5), p(4, 0)]],
    ['非隣接辺の途中への接触', [p(0, 0), p(8, 0), p(8, 8), p(4, 0), p(0, 8)]],
    ['離れた辺同士の重なり', [p(0, 0), p(9, 0), p(9, 9), p(7, 0), p(3, 0), p(0, 9)]],
  ])('%sを検出する', (_, vertices) => {
    for (const ring of [vertices, reversed(vertices), rotate(vertices)]) {
      expect(hasSelfIntersection(ring)).toBe(true);
      expect(() => checkPolygon(ring, 10, 10)).toThrow(GeometryError);
    }
  });
});

describe('撮影地点の内外判定', () => {
  it.each<[string, Point[], Point, PointInPolygonResult]>([
    ['中央', square, p(5, 5), 'inside'],
    ['外部', square, p(11, 5), 'outside'],
    ['水平な辺', square, p(6, 0), 'boundary'],
    ['垂直な辺', square, p(10, 5), 'boundary'],
    ['斜辺', triangle, p(3, 7), 'boundary'],
    ['小数座標の斜辺', [p(0.1, 0.3), p(0.3, 0.7), p(0, 1)], p(0.2, 0.5), 'boundary'],
    ['頂点', square, p(0, 0), 'boundary'],
    ['水平な辺の延長線', square, p(-1, 0), 'outside'],
    ['斜辺の延長線', triangle, p(11, -1), 'outside'],
    ['L字型の内部', lShape, p(30, 65), 'inside'],
    ['L字型のくぼみ', lShape, p(65, 60), 'outside'],
    ['L字型の内角', lShape, p(50, 40), 'boundary'],
    ['半直線が内角を通る', lShape, p(20, 40), 'inside'],
    ['半直線が頂点をかすめる', triangle, p(-1, 10), 'outside'],
    ['辺のすぐ内側', square, p(10 - 1e-12, 5), 'inside'],
    ['辺のすぐ外側', square, p(10 + 1e-12, 5), 'outside'],
  ])('%s', (_, vertices, point, expected) => {
    for (const ring of [vertices, reversed(vertices), rotate(vertices)]) {
      expect(classifyPointInPolygon(point, ring)).toBe(expected);
    }
  });

  it('共有辺と共有頂点では両方の部屋が境界になる', () => {
    const neighbor = rect(10, 0, 20, 10);
    for (const point of [p(10, 5), p(10, 0)]) {
      expect(classifyPointInPolygon(point, square)).toBe('boundary');
      expect(classifyPointInPolygon(point, neighbor)).toBe('boundary');
    }
    expect(classifyPointInPolygon(p(0, 5), neighbor)).toBe('outside');
  });
});

describe('正の面積を持つ重なり', () => {
  // 水平な走査線が左右2つの内部区間を通るコの字型。
  const uShape = [p(0, 0), p(10, 0), p(10, 10), p(8, 10), p(8, 2), p(2, 2), p(2, 10), p(0, 10)];
  it.each<[string, Point[], Point[], boolean]>([
    ['離れている', square, rect(11, 11, 12, 12), false],
    ['頂点だけ共有', square, rect(10, 10, 20, 20), false],
    ['辺全体を共有', square, rect(10, 0, 20, 10), false],
    ['辺の一部を共有', square, rect(10, 2, 20, 4), false],
    ['斜辺全体を共有', triangle, [p(0, 10), p(10, 0), p(10, 10)], false],
    ['斜辺の一部を共有', triangle, [p(1, 9), p(4, 6), p(7, 9)], false],
    ['斜辺の途中に頂点が接する', triangle, [p(5, 5), p(8, 6), p(6, 8)], false],
    ['L字のくぼみに収まる', lShape, rect(50, 40, 90, 80), false],
    ['左右の区間の間に収まる', uShape, rect(2, 3, 8, 9), false],
    ['一部が重なる', square, rect(5, 5, 15, 15), true],
    ['完全包含', square, rect(2, 3, 4, 5), true],
    ['完全一致', square, square, true],
    ['辺の途中に頂点を追加した同一形状', square, splitEdge, true],
    ['十字型', rect(0, 4, 10, 6), rect(4, 0, 6, 10), true],
    ['同じ高さで横方向に重なる', square, rect(5, 0, 15, 10), true],
    ['L字の一部と重なる', lShape, rect(49, 40, 90, 80), true],
    ['右の区間だけに重なる', uShape, rect(8, 4, 9, 8), true],
    ['微小な幅で重なる', square, rect(10 - 1e-12, 0, 20, 10), true],
    ['斜辺のすぐ内側に入る', triangle, [p(5, 5 - 1e-12), p(8, 6), p(6, 8)], true],
    ['高さが隣り合う浮動小数点数', square, rect(1, 1, 2, 1 + Number.EPSILON), true],
  ])('%s（引数順・頂点順・始点を変えても同じ）', (_, a, b, expected) => {
    for (const first of [a, rotate(a), reversed(a)]) {
      for (const second of [b, rotate(b), reversed(b)]) {
        expect(polygonsOverlap(first, second)).toBe(expected);
        expect(polygonsOverlap(second, first)).toBe(expected);
      }
    }
  });
});

it('入力の頂点配列・座標・撮影地点を変更しない', () => {
  const frozen = Object.freeze(lShape.map((v) => Object.freeze({ ...v })));
  const other = Object.freeze(square.map((v) => Object.freeze({ ...v })));
  const point = Object.freeze(p(25, 30));
  checkPolygon(frozen, 100, 100);
  expect(polygonArea(frozen)).toBe(4000);
  expect(hasSelfIntersection(frozen)).toBe(false);
  expect(classifyPointInPolygon(point, frozen)).toBe('inside');
  expect(polygonsOverlap(frozen, other)).toBe(false);
  expect(frozen).toEqual(lShape);
  expect(other).toEqual(square);
  expect(point).toEqual(p(25, 30));
});
