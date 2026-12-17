import { describe, expect, it } from 'vitest';
import { readExif, toIso } from './exif';

// テスト用に、EXIFだけを持つ小さなJPEGの先頭部分を作る（本物の写真は使わない）

type Field = { tag: number; type: 2 | 4 | 5; value: string | number | [number, number] };

function buildJpeg({ little, ifd0, exif, gps }: { little: boolean; ifd0: Field[]; exif: Field[]; gps: Field[] }): ArrayBuffer {
  const buf = new ArrayBuffer(1024);
  const v = new DataView(buf);
  const u16 = (p: number, x: number) => v.setUint16(p, x, little);
  const u32 = (p: number, x: number) => v.setUint32(p, x, little);
  v.setUint16(0, 0xffd8);
  v.setUint16(2, 0xffe1);
  v.setUint16(4, 1000);
  v.setUint32(6, 0x45786966); // "Exif"
  v.setUint16(10, 0);
  const t = 12; // TIFF の先頭
  v.setUint16(t, little ? 0x4949 : 0x4d4d);
  u16(t + 2, 42);
  u32(t + 4, 8);
  let free = 400; // 長い値を置く場所（TIFFの先頭からの位置）

  const writeIfd = (at: number, fields: Field[]) => {
    u16(t + at, fields.length);
    fields.forEach((f, i) => {
      const e = t + at + 2 + i * 12;
      u16(e, f.tag);
      u16(e + 2, f.type);
      if (f.type === 2 && typeof f.value === 'string') {
        const bytes = [...f.value].map((c) => c.charCodeAt(0)).concat(0);
        u32(e + 4, bytes.length);
        const target = bytes.length > 4 ? t + free : e + 8;
        if (bytes.length > 4) {
          u32(e + 8, free);
          free += bytes.length;
        }
        bytes.forEach((b, j) => v.setUint8(target + j, b));
      } else if (f.type === 5 && Array.isArray(f.value)) {
        u32(e + 4, 1);
        u32(e + 8, free);
        u32(t + free, f.value[0]);
        u32(t + free + 4, f.value[1]);
        free += 8;
      } else if (f.type === 4 && typeof f.value === 'number') {
        u32(e + 4, 1);
        u32(e + 8, f.value);
      }
    });
    u32(t + at + 2 + fields.length * 12, 0);
  };

  writeIfd(8, [...ifd0, { tag: 0x8769, type: 4, value: 100 }, { tag: 0x8825, type: 4, value: 200 }]);
  writeIfd(100, exif);
  writeIfd(200, gps);
  return buf;
}

describe('readExif', () => {
  it('撮影日時、タイムゾーン、方位を読む（ビッグエンディアン）', () => {
    const jpeg = buildJpeg({
      little: false,
      ifd0: [],
      exif: [
        { tag: 0x9003, type: 2, value: '2026:12:14 09:12:30' },
        { tag: 0x9011, type: 2, value: '+09:00' },
      ],
      gps: [{ tag: 0x0011, type: 5, value: [9050, 100] }],
    });
    expect(readExif(jpeg)).toEqual({ takenAt: '2026-12-14T09:12:30+09:00', directionDeg: 90.5 });
  });

  it('リトルエンディアンでも読める。タイムゾーンがなければ日本時間にする', () => {
    const jpeg = buildJpeg({
      little: true,
      ifd0: [],
      exif: [{ tag: 0x9003, type: 2, value: '2026:12:14 18:00:00' }],
      gps: [],
    });
    expect(readExif(jpeg)).toEqual({ takenAt: '2026-12-14T18:00:00+09:00' });
  });

  it('DateTimeOriginal がなければ DateTime を使う', () => {
    const jpeg = buildJpeg({
      little: false,
      ifd0: [{ tag: 0x0132, type: 2, value: '2026:01:02 03:04:05' }],
      exif: [],
      gps: [],
    });
    expect(readExif(jpeg).takenAt).toBe('2026-01-02T03:04:05+09:00');
  });

  it('方位の360は0にする', () => {
    const jpeg = buildJpeg({ little: false, ifd0: [], exif: [], gps: [{ tag: 0x0011, type: 5, value: [360, 1] }] });
    expect(readExif(jpeg).directionDeg).toBe(0);
  });

  it('JPEGでない、壊れているデータは空を返す', () => {
    expect(readExif(new ArrayBuffer(10))).toEqual({});
    const broken = buildJpeg({ little: false, ifd0: [], exif: [], gps: [] }).slice(0, 30);
    expect(readExif(broken)).toEqual({});
  });
});

describe('toIso', () => {
  it('0000年などの読めない日付は使わない', () => {
    expect(toIso('0000:00:00 00:00:00', undefined)).toBeUndefined();
    expect(toIso('昨日', undefined)).toBeUndefined();
  });

  it('タイムゾーンの形が違えば日本時間にする', () => {
    expect(toIso('2026:12:14 09:12:30', 'JST')).toBe('2026-12-14T09:12:30+09:00');
  });
});
