import { getSupabase } from './client';

// 画像の保存（spec.md 5章）。バケットは非公開で、表示には期限1時間の署名付きURLを使う。
// 署名付きURLは知っていれば誰でも開けるので、メモリの中だけで使い回し、保存や共有をしない

export type Bucket = 'plans' | 'photos';

export const newId = () => crypto.randomUUID();

/** パスの先頭の {site_id} で、どのチームのファイルかを判定する。この形を変えない */
export const storagePaths = {
  planOriginal: (siteId: string, planId: string) => `${siteId}/${planId}/original-${newId()}.jpg`,
  planCorrected: (siteId: string, planId: string) => `${siteId}/${planId}/corrected-${newId()}.jpg`,
  photoImage: (siteId: string, photoId: string) => `${siteId}/${photoId}/image.jpg`,
  photoThumb: (siteId: string, photoId: string) => `${siteId}/${photoId}/thumb.jpg`,
};

export async function uploadImage(bucket: Bucket, path: string, blob: Blob): Promise<void> {
  const { error } = await getSupabase().storage.from(bucket).upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
}

export async function removeFiles(bucket: Bucket, paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await getSupabase().storage.from(bucket).remove(paths);
  if (error) throw error;
}

/** DBの追加に失敗したときの後片付け。ここでの失敗は元のエラーを隠さないよう、無視する */
export async function removeFilesQuietly(bucket: Bucket, paths: string[]): Promise<void> {
  try {
    await removeFiles(bucket, paths);
  } catch {
    // 消せなかったファイルは残るが、DBに行がないので画面には出ない
  }
}

export async function downloadFile(bucket: Bucket, path: string): Promise<Blob> {
  const { data, error } = await getSupabase().storage.from(bucket).download(path);
  if (error) throw error;
  return data;
}

const EXPIRES_IN = 60 * 60;
const REUSE_MS = 50 * 60 * 1000;
const cache = new Map<string, { url: string; until: number }>();

export async function signedUrl(bucket: Bucket, path: string): Promise<string> {
  const key = `${bucket}/${path}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data, error } = await getSupabase().storage.from(bucket).createSignedUrl(path, EXPIRES_IN);
  if (error) throw error;
  cache.set(key, { url: data.signedUrl, until: Date.now() + REUSE_MS });
  return data.signedUrl;
}

/** 一覧の小さい画像など、たくさんのURLを1回でもらう */
export async function signedUrls(bucket: Bucket, paths: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const missing: string[] = [];
  for (const path of new Set(paths)) {
    const hit = cache.get(`${bucket}/${path}`);
    if (hit && hit.until > Date.now()) result.set(path, hit.url);
    else missing.push(path);
  }
  if (missing.length) {
    const { data, error } = await getSupabase().storage.from(bucket).createSignedUrls(missing, EXPIRES_IN);
    if (error) throw error;
    for (const item of data) {
      if (item.path && item.signedUrl) {
        cache.set(`${bucket}/${item.path}`, { url: item.signedUrl, until: Date.now() + REUSE_MS });
        result.set(item.path, item.signedUrl);
      }
    }
  }
  return result;
}
