import { signedUrls, type Bucket } from '../db/storage';
import { useAsync } from './useAsync';

const empty = new Map<string, string>();

/** 一覧の小さい画像など、たくさんの画像のURLをまとめてもらう */
export function useSignedUrls(bucket: Bucket, paths: string[]): Map<string, string> {
  const unique = [...new Set(paths)].sort();
  const { state } = useAsync(() => (unique.length ? signedUrls(bucket, unique) : Promise.resolve(empty)), `${bucket}:${unique.join('|')}`);
  return state.status === 'ok' ? state.data : empty;
}
