import { describe, expect, it } from 'vitest';
import {
  calibrationFromColumns,
  calibrationToColumns,
  checkCalibration,
  formatMeters,
  formatPosition,
  pointNameAt,
  toMillimeters,
  type Calibration,
} from './calibration';
import { GeometryError } from './homography';

const cal: Calibration = {
  a: { x: 60, y: 60, xMm: 0, yMm: 0 },
  b: { x: 940, y: 60, xMm: 28800, yMm: 0 },
};

describe('基準点', () => {
  it('2点が指定した実寸に一致する', () => {
    expect(toMillimeters(cal, { x: 60, y: 60 })).toEqual({ xMm: 0, yMm: 0 });
    const b = toMillimeters(cal, { x: 940, y: 60 });
    expect(b.xMm).toBeCloseTo(28800, 6);
    expect(b.yMm).toBeCloseTo(0, 6);
  });

  it('間の点は縮尺どおりになる（下が+Y）', () => {
    const p = toMillimeters(cal, { x: 500, y: 160 });
    expect(p.xMm).toBeCloseTo(14400, 6);
    expect(p.yMm).toBeCloseTo((100 * 28800) / 880, 6);
  });

  it('図面が回っていても2点は一致する', () => {
    const rotated: Calibration = {
      a: { x: 100, y: 100, xMm: 1000, yMm: 2000 },
      b: { x: 100, y: 600, xMm: 11000, yMm: 2000 },
    };
    const b = toMillimeters(rotated, { x: 100, y: 600 });
    expect(b.xMm).toBeCloseTo(11000, 6);
    expect(b.yMm).toBeCloseTo(2000, 6);
  });

  it('同じ位置の2点はエラーになる', () => {
    const same: Calibration = { a: cal.a, b: { ...cal.b, x: 60, y: 60 } };
    expect(() => checkCalibration(same)).toThrow(GeometryError);
    expect(() => toMillimeters(same, { x: 0, y: 0 })).toThrow(GeometryError);
  });

  it('同じ実寸の2点はエラーになる', () => {
    expect(() => checkCalibration({ a: cal.a, b: { ...cal.b, xMm: 0 } })).toThrow(GeometryError);
  });
});

describe('DBの列との変換', () => {
  it('8列から読み、8列に戻せる', () => {
    const columns = calibrationToColumns(cal);
    expect(calibrationFromColumns(columns)).toEqual(cal);
  });

  it('1つでも空なら未設定', () => {
    expect(calibrationFromColumns({ ...calibrationToColumns(cal), cal_b_y_mm: null })).toBeNull();
    expect(calibrationToColumns(null).cal_a_x).toBeNull();
  });
});

describe('表示', () => {
  it('mで出す', () => {
    expect(formatMeters(12345)).toBe('12.35 m');
    expect(formatPosition(null, { x: 0, y: 0 })).toBe('基準点が未設定');
    expect(formatPosition(cal, { x: 500, y: 60 })).toBe('X 14.40 m / Y 0.00 m（目安）');
  });
});

describe('地点の名前の初期値', () => {
  it('基準点があれば座標から作る', () => {
    expect(pointNameAt(cal, { x: 500, y: 60 }, 3)).toBe('地点 X14.4 Y0.0');
  });
  it('基準点がなければ番号にする', () => {
    expect(pointNameAt(null, { x: 0, y: 0 }, 3)).toBe('地点4');
  });
});
