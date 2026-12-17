import { signedUrl, type Bucket } from '../db/storage';
import { useAsync } from './useAsync';

/** 非公開の画像を表示するための署名付きURL。path が null の間は読み込まない */
export function useSignedUrl(bucket: Bucket, path: string | null): { url: string | null; error: string | null } {
  const { state } = useAsync(() => (path ? signedUrl(bucket, path) : Promise.resolve(null)), `${bucket}/${path ?? ''}`);
  if (state.status === 'ok') return { url: state.data, error: null };
  if (state.status === 'error') return { url: null, error: state.message };
  return { url: null, error: null };
}
