import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../db/errors';

// DBからの読み込みを、読み込み中・エラー・成功の3つの状態で扱う。
// key が変わったら読み込み直す。reload() のときは、前のデータを出したまま読み込む

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ok'; data: T };

export function useAsync<T>(load: () => Promise<T>, key: string): { state: AsyncState<T>; reload: () => void } {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const [version, setVersion] = useState(0);
  const [entry, setEntry] = useState<{ key: string; state: AsyncState<T> }>({ key, state: { status: 'loading' } });

  useEffect(() => {
    let alive = true;
    loadRef.current().then(
      (data) => {
        if (alive) setEntry({ key, state: { status: 'ok', data } });
      },
      (error: unknown) => {
        if (alive) setEntry({ key, state: { status: 'error', message: errorMessage(error) } });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // 別の key のデータは出さない
  const state: AsyncState<T> = entry.key === key ? entry.state : { status: 'loading' };
  return { state, reload };
}
