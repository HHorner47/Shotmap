// 写真のEXIFから、撮影日時と方位（GPSImgDirection）を読む。
// 外から来るデータなので、形が違ったり壊れていたりしても、読めた分だけ返す（AGENTS.md 8章）

export type ExifInfo = {
  /** ISO 8601。タイムゾーンがなければ日本時間（+09:00）として扱う（spec.md 2章） */
  takenAt?: string;
  /** 北=0の時計回り、0以上360未満 */
  directionDeg?: number;
};

const TAG = {
  dateTime: 0x0132,
  exifIfd: 0x8769,
  gpsIfd: 0x8825,
  dateTimeOriginal: 0x9003,
  offsetTimeOriginal: 0x9011,
  gpsImgDirection: 0x0011,
} as const;

type Entry = { count: number; at: number };

export function readExif(buffer: ArrayBuffer): ExifInfo {
  try {
    const view = new DataView(buffer);
    if (view.getUint16(0) !== 0xffd8) return {};
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      const length = view.getUint16(offset + 2);
      if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966 && view.getUint16(offset + 8) === 0) {
        return readTiff(view, offset + 10);
      }
      offset += 2 + length;
    }
  } catch {
    // 途中で壊れていたら、読めなかったものとして扱う
  }
  return {};
}

function readTiff(view: DataView, start: number): ExifInfo {
  const little = view.getUint16(start) === 0x4949;
  const u16 = (p: number) => view.getUint16(p, little);
  const u32 = (p: number) => view.getUint32(p, little);

  const readIfd = (at: number): Map<number, Entry> => {
    const entries = new Map<number, Entry>();
    const n = u16(at);
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12;
      entries.set(u16(e), { count: u32(e + 4), at: e + 8 });
    }
    return entries;
  };
  const ascii = (entry: Entry | undefined): string | undefined => {
    if (!entry) return undefined;
    const p = entry.count > 4 ? start + u32(entry.at) : entry.at;
    let s = '';
    for (let i = 0; i < entry.count; i++) {
      const c = view.getUint8(p + i);
      if (c === 0) break;
      s += String.fromCharCode(c);
    }
    return s;
  };
  const rational = (entry: Entry | undefined): number | undefined => {
    if (!entry) return undefined;
    const p = start + u32(entry.at);
    const den = u32(p + 4);
    return den ? u32(p) / den : undefined;
  };
  const sub = (ifd: Map<number, Entry>, tag: number) => {
    const entry = ifd.get(tag);
    return entry ? readIfd(start + u32(entry.at)) : new Map<number, Entry>();
  };

  const ifd0 = readIfd(start + u32(start + 4));
  const exif = sub(ifd0, TAG.exifIfd);
  const gps = sub(ifd0, TAG.gpsIfd);

  const info: ExifInfo = {};
  const takenAt = toIso(ascii(exif.get(TAG.dateTimeOriginal)) ?? ascii(ifd0.get(TAG.dateTime)), ascii(exif.get(TAG.offsetTimeOriginal)));
  if (takenAt) info.takenAt = takenAt;
  const dir = rational(gps.get(TAG.gpsImgDirection));
  if (dir !== undefined && Number.isFinite(dir) && dir >= 0 && dir <= 360) info.directionDeg = dir % 360;
  return info;
}

/** "2026:12:14 09:12:30" と "+09:00" から ISO 8601 を作る */
export function toIso(date: string | undefined, offset: string | undefined): string | undefined {
  const m = date?.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/);
  if (!m) return undefined;
  const zone = offset && /^[+-]\d\d:\d\d$/.test(offset) ? offset : '+09:00';
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}${zone}`;
  return Number.isNaN(new Date(iso).getTime()) || m[1] === '0000' ? undefined : iso;
}
