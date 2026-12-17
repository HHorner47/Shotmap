// 写真のラベル。DBの check と同じ6つ（spec.md 2章 photos.label）

export const PHOTO_LABELS = ['配筋検査', '型枠検査', '設備', '仕上げ', '是正', 'その他'] as const;

export type PhotoLabel = (typeof PHOTO_LABELS)[number];

/** DBやフォームの値を読む。知らない値や空は null */
export function toPhotoLabel(value: string | null | undefined): PhotoLabel | null {
  return PHOTO_LABELS.find((label) => label === value) ?? null;
}
