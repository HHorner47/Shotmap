import { warpPixels, type Quad } from '../geometry';

// 画像の読み込み、縮小、JPEGへの変換。ブラウザの canvas を使う（計算そのものは shared/geometry）

export class ImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageError';
  }
}

/** 写真の向き（EXIFの回転）を反映して読み込む */
export async function decodeImage(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    // 古いSafariなど、imageOrientation を知らないブラウザ向け。
    // <img> は写真の向きを反映して表示するので、いったん canvas に描いてから読む
    try {
      return await createImageBitmap(await drawWithImg(blob));
    } catch {
      throw new ImageError('画像を読み込めませんでした。JPEGかPNGの写真を選んでください');
    }
  }
}

async function drawWithImg(blob: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageError('画像を描けませんでした（canvasが使えません）');
    ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 長い辺が maxSide を超えないよう縮小して、canvas に描く */
export function toCanvas(source: ImageBitmap | HTMLCanvasElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ImageError('画像を描けませんでした（canvasが使えません）');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToJpeg(canvas: HTMLCanvasElement, quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new ImageError('画像をJPEGにできませんでした'))),
      'image/jpeg',
      quality,
    );
  });
}

/** 元の画像の四隅の部分を、width x height に補正した canvas を作る */
export function warpCanvas(source: HTMLCanvasElement, quad: Quad, width: number, height: number): HTMLCanvasElement {
  const srcCtx = source.getContext('2d');
  if (!srcCtx) throw new ImageError('画像を読めませんでした（canvasが使えません）');
  const src = srcCtx.getImageData(0, 0, source.width, source.height);
  const pixels = warpPixels(src, quad, width, height);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new ImageError('画像を描けませんでした（canvasが使えません）');
  ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
  return out;
}

/** 重い処理の前に、画面に「処理中」を出す時間を作る */
export const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
