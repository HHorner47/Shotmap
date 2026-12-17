import { useCallback, useEffect, useRef, useState } from 'react';
import { circularMean, headingFromOrientation } from '../../shared/geometry';

// スマホのコンパス。HTTPSが必要で、iPhoneでは利用者の操作をきっかけに許可を求める（AGENTS.md 8章）。
// 使えない・拒否されたときも、手で向きを入れて続けられるようにする

export type CompassState = 'off' | 'waiting' | 'on' | 'denied' | 'unavailable';

type PermissionCtor = { requestPermission: () => Promise<string> };

/** iPhone の Safari だけにある DeviceOrientationEvent.requestPermission を確かめる */
function hasRequestPermission(value: unknown): value is PermissionCtor {
  return typeof value === 'function' && 'requestPermission' in value && typeof value.requestPermission === 'function';
}

/** 鉄骨などでぶれるので、少しの間の読み取りを平均する */
const KEEP_MS = 1500;

export function useCompass() {
  const [state, setState] = useState<CompassState>('off');
  const [heading, setHeading] = useState<number | null>(null);
  const readings = useRef<{ at: number; deg: number }[]>([]);
  const listener = useRef<((e: Event) => void) | null>(null);

  const stop = useCallback(() => {
    if (listener.current) {
      window.removeEventListener('deviceorientationabsolute', listener.current);
      window.removeEventListener('deviceorientation', listener.current);
      listener.current = null;
    }
  }, []);

  useEffect(() => stop, [stop]);

  /** ボタンを押したときに呼ぶ（iPhoneでは、押した操作の中で許可を求める必要がある） */
  const start = useCallback(async () => {
    if (!window.isSecureContext || typeof DeviceOrientationEvent === 'undefined') {
      setState('unavailable');
      return;
    }
    const ctor: unknown = DeviceOrientationEvent;
    if (hasRequestPermission(ctor)) {
      try {
        if ((await ctor.requestPermission()) !== 'granted') {
          setState('denied');
          return;
        }
      } catch {
        setState('denied');
        return;
      }
    }
    stop();
    const onEvent = (event: Event) => {
      if (!(event instanceof DeviceOrientationEvent)) return;
      let deg: number | null = null;
      if ('webkitCompassHeading' in event && typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)) {
        deg = event.webkitCompassHeading;
      } else if ((event.type === 'deviceorientationabsolute' || event.absolute) && event.alpha !== null) {
        deg = headingFromOrientation(event.alpha, event.beta ?? 0, event.gamma ?? 0, screen.orientation?.angle ?? 0);
      }
      if (deg === null) return;
      const now = Date.now();
      readings.current = [...readings.current.filter((r) => now - r.at < KEEP_MS), { at: now, deg }];
      setHeading(circularMean(readings.current.map((r) => r.deg)));
      setState('on');
    };
    listener.current = onEvent;
    window.addEventListener('deviceorientationabsolute', onEvent);
    window.addEventListener('deviceorientation', onEvent);
    setState('waiting');
    // しばらく値が来なければ、この端末では使えない
    setTimeout(() => {
      if (!readings.current.length) {
        stop();
        setState('unavailable');
      }
    }, 2500);
  }, [stop]);

  /** ms の間に読めた値の平均。読めなければ null */
  const sample = useCallback(
    (ms = 900) =>
      new Promise<number | null>((resolve) => {
        const from = Date.now();
        setTimeout(() => {
          resolve(circularMean(readings.current.filter((r) => r.at >= from).map((r) => r.deg)));
        }, ms);
      }),
    [],
  );

  return { state, heading, start, sample };
}
