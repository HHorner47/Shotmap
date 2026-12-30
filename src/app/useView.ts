import { useCallback, useEffect, useState } from 'react';

// いま開いている画面。ブラウザやスマホの「戻る」でも前の画面に戻れるよう、履歴に残す

export type View = 'home' | 'sites' | 'report' | 'setup' | 'team';

const VIEWS: readonly View[] = ['home', 'sites', 'report', 'setup', 'team'];

function readView(state: unknown): View {
  if (typeof state !== 'object' || state === null || !('view' in state)) return 'home';
  return VIEWS.find((v) => v === state.view) ?? 'home';
}

export function useView(): { view: View; open: (view: View) => void } {
  const [view, setView] = useState<View>(() => readView(window.history.state));

  useEffect(() => {
    const onPop = (event: PopStateEvent) => setView(readView(event.state));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const open = useCallback((next: View) => {
    setView(next);
    window.scrollTo(0, 0);
    if (readView(window.history.state) !== next) window.history.pushState({ view: next }, '');
  }, []);

  return { view, open };
}
