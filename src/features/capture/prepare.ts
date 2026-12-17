import { canvasToJpeg, decodeImage, toCanvas } from '../../shared/media';
import { readExif, type ExifInfo } from './exif';

// 選んだ写真を、保存する大きさの写真と一覧用の小さい画像にする

export const IMAGE_MAX_SIDE = 2048;
export const THUMB_MAX_SIDE = 320;
/** EXIFは写真の先頭にあるので、全部は読まない */
const EXIF_BYTES = 256 * 1024;

export type Prepared = {
  image: Blob;
  thumb: Blob;
  exif: ExifInfo;
  /** EXIFの撮影日時。なければファイルの更新日時 */
  takenAt: string;
};

export async function preparePhoto(file: File): Promise<Prepared> {
  const exif = readExif(await file.slice(0, EXIF_BYTES).arrayBuffer());
  const bitmap = await decodeImage(file);
  try {
    const image = await canvasToJpeg(toCanvas(bitmap, IMAGE_MAX_SIDE), 0.85);
    const thumb = await canvasToJpeg(toCanvas(bitmap, THUMB_MAX_SIDE), 0.7);
    const takenAt = exif.takenAt ?? new Date(file.lastModified || Date.now()).toISOString();
    return { image, thumb, exif, takenAt };
  } finally {
    bitmap.close();
  }
}
