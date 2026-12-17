import { describe, expect, it } from 'vitest';
import {
  arrowAngle,
  circularMean,
  directionLabel,
  directionName,
  headingFromOrientation,
  normalizeDeg,
  toDirectionSource,
} from './direction';

describe('向き', () => {
  it('0、359はそのまま、360は0、負の値は360を足す', () => {
    expect(normalizeDeg(0)).toBe(0);
    expect(normalizeDeg(359)).toBe(359);
    expect(normalizeDeg(360)).toBe(0);
    expect(normalizeDeg(-90)).toBe(270);
    expect(normalizeDeg(-360)).toBe(0);
    expect(normalizeDeg(725)).toBe(5);
  });

  it('図面の矢印は direction_deg - north_deg', () => {
    expect(arrowAngle(90, 0)).toBe(90);
    // 図面の上が東（90）なら、東向きの写真の矢印は図面の上（0）を向く
    expect(arrowAngle(90, 90)).toBe(0);
    // マイナスになったら360を足す
    expect(arrowAngle(0, 90)).toBe(270);
    expect(arrowAngle(359, 1)).toBe(358);
  });

  it('8方位の名前', () => {
    expect(directionName(0)).toBe('北');
    expect(directionName(359)).toBe('北');
    expect(directionName(22)).toBe('北');
    expect(directionName(23)).toBe('北東');
    expect(directionName(90)).toBe('東');
    expect(directionName(-90)).toBe('西');
    expect(directionName(null)).toBe('未設定');
    expect(directionLabel(90.4)).toBe('東（90°）');
    expect(directionLabel(359.6)).toBe('北（0°）');
  });

  it('角度の平均は0をまたいでも正しい', () => {
    expect(circularMean([350, 10])).toBeCloseTo(0, 6);
    expect(circularMean([80, 100])).toBeCloseTo(90, 6);
    expect(circularMean([])).toBeNull();
    expect(circularMean([0, 180])).toBeNull();
  });
});

describe('スマホの傾きからの方位', () => {
  it('立てて構え、alpha=0 なら北', () => {
    expect(headingFromOrientation(0, 90, 0)).toBeCloseTo(0, 6);
  });

  it('alpha は反時計回りなので、alpha=90 は西', () => {
    expect(headingFromOrientation(90, 90, 0)).toBeCloseTo(270, 6);
  });

  it('平らに置いたときは画面の上の向き', () => {
    expect(headingFromOrientation(270, 0, 0)).toBeCloseTo(90, 6);
  });
});

describe('toDirectionSource', () => {
  it('知っている値だけ読む', () => {
    expect(toDirectionSource('compass')).toBe('compass');
    expect(toDirectionSource('gps')).toBeNull();
    expect(toDirectionSource(null)).toBeNull();
  });
});
