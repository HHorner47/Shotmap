import { canvasToJpeg, decodeImage, toCanvas } from '../../shared/media';

// 図面の元の写真を読み込む。大きすぎる写真は縮小し、JPEGにそろえて保存する
// （iPhoneのHEICなど、ブラウザによって表示できない形式を残さないため）

export const SOURCE_MAX_SIDE = 3200;

export type Source = { canvas: HTMLCanvasElement; blob: Blob };

export async function loadSource(file: Blob): Promise<Source> {
  const bitmap = await decodeImage(file);
  const canvas = toCanvas(bitmap, SOURCE_MAX_SIDE);
  bitmap.close();
  const blob = await canvasToJpeg(canvas, 0.9);
  return { canvas, blob };
}
