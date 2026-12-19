import { signedUrl } from '../../shared/db';
import { directionName } from '../../shared/geometry';
import { saveBlob } from '../../shared/media';
import type { Photo } from '../../shared/types';

// 写真を1枚ずつダウンロードする（AGENTS.md 8章「写真のダウンロード」）

const pad = (n: number) => String(n).padStart(2, '0');

/** ファイル名に使えない文字と空白を除く */
export function sanitizeFilePart(text: string): string {
  return [...text]
    .filter((ch) => ch.charCodeAt(0) >= 0x20)
    .join('')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '')
    .replace(/^\.+|\.+$/g, '');
}

/** 撮影日時_地点名_向き.jpg（例: 20261214-0912_事務室中央_東.jpg）。未分類は地点名を「未分類」にする */
export function photoFileName(photo: Pick<Photo, 'taken_at' | 'direction_deg'>, pointName: string | null): string {
  const d = new Date(photo.taken_at);
  const stamp = Number.isNaN(d.getTime())
    ? '日時不明'
    : `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  const place = sanitizeFilePart(pointName ?? '未分類') || '地点名なし';
  const direction = photo.direction_deg === null ? '向き未設定' : directionName(photo.direction_deg);
  return `${stamp}_${place}_${direction}.jpg`;
}

/** 署名付きURLの画像を取得してから保存する */
export async function downloadPhoto(photo: Photo, pointName: string | null): Promise<string> {
  const response = await fetch(await signedUrl('photos', photo.image_path));
  if (!response.ok) throw new Error(`写真を取得できませんでした（${response.status}）`);
  const name = photoFileName(photo, pointName);
  saveBlob(await response.blob(), name);
  return name;
}
