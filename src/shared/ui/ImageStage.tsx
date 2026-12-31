import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { Point } from '../geometry';
import { Button } from './Button';
import { initialZoom, normalize, viewOf, zoomAt, type Zoom } from './zoom';

// 図面などの画像をSVGで表示し、タップした位置を画像のpxで返す（図面はSVGで描く: AGENTS.md 3章）。
// 拡大（ボタン、Ctrl+ホイール、2本指）、拡大中のドラッグでの移動、印（data-handle）のドラッグができる

type Props = {
  src: string | null;
  width: number;
  height: number;
  label: string;
  startZoom?: Zoom;
  /** タップした位置（画像のpx）、タップした要素（ピンなど data-* を持つもの）、画面の1pxが画像の何pxか */
  onTap?: (point: Point, target: Element | null, unit: number) => void;
  /** data-handle="名前" を付けた要素をドラッグしたとき */
  onHandleMove?: (handle: string, point: Point) => void;
  /** 印の大きさをそろえるため、画面の1pxが画像の何pxかを渡す */
  children?: (unit: number) => ReactNode;
  className?: string;
};

type Gesture =
  | { kind: 'tap'; x: number; y: number; zoom: Zoom; target: Element | null }
  | { kind: 'pan'; x: number; y: number; zoom: Zoom }
  | { kind: 'handle'; handle: string }
  | { kind: 'pinch'; distance: number; zoom: Zoom };

const MOVE_THRESHOLD = 8;

export function ImageStage({ src, width, height, label, startZoom, onTap, onHandleMove, children, className = '' }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState<Zoom>(() => startZoom ?? initialZoom(width, height));
  const [cssWidth, setCssWidth] = useState(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);

  // 画像の大きさが変わったら、表示を全体に戻す
  const [size, setSize] = useState({ width, height });
  if (size.width !== width || size.height !== height) {
    setSize({ width, height });
    setZoom(initialZoom(width, height));
  }

  const view = viewOf(zoom, width, height);
  const unit = cssWidth > 0 ? view.w / cssWidth : Math.max(width, height) / 800;

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setCssWidth(el.clientWidth));
    observer.observe(el);
    setCssWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  const toImage = (clientX: number, clientY: number): Point | null => {
    const ctm = svg.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };

  // Ctrl+ホイール（トラックパッドのピンチも同じ）で拡大。拡大中はホイールだけで拡大・縮小
  const wheelState = useRef({ zoom, width, height });
  useEffect(() => {
    wheelState.current = { zoom, width, height };
  });
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      const { zoom: z, width: w, height: h } = wheelState.current;
      if (!(event.ctrlKey || event.metaKey || z.s > 1)) return;
      event.preventDefault();
      const ctm = el.getScreenCTM();
      if (!ctm) return;
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
      setZoom(zoomAt(z, z.s * (event.deltaY < 0 ? 1.2 : 1 / 1.2), w, h, p.x, p.y));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const pinchDistance = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      gesture.current = { kind: 'pinch', distance: pinchDistance(), zoom };
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const handle = onHandleMove ? target?.closest('[data-handle]')?.getAttribute('data-handle') : null;
    gesture.current = handle
      ? { kind: 'handle', handle }
      : { kind: 'tap', x: event.clientX, y: event.clientY, zoom, target };
  };

  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch') {
      const d = pinchDistance();
      if (g.distance > 0 && d > 0) setZoom(zoomAt(g.zoom, (g.zoom.s * d) / g.distance, width, height));
      return;
    }
    if (g.kind === 'handle') {
      const p = toImage(event.clientX, event.clientY);
      if (p) onHandleMove?.(g.handle, p);
      return;
    }
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (g.kind === 'tap') {
      if (Math.hypot(dx, dy) < MOVE_THRESHOLD) return;
      if (g.zoom.s <= 1) {
        gesture.current = null; // 拡大していなければ、ページのスクロールにまかせる
        return;
      }
      gesture.current = { kind: 'pan', x: g.x, y: g.y, zoom: g.zoom };
    }
    const k = cssWidth > 0 ? viewOf(g.zoom, width, height).w / cssWidth : 1;
    setZoom(normalize({ ...g.zoom, cx: g.zoom.cx - dx * k, cy: g.zoom.cy - dy * k }, width, height));
  };

  const onPointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.delete(event.pointerId);
    const g = gesture.current;
    if (g?.kind === 'tap') {
      const p = toImage(event.clientX, event.clientY);
      if (p) onTap?.(p, g.target, unit);
    }
    if (pointers.current.size === 0 || g?.kind === 'pinch') gesture.current = null;
  };

  const onPointerCancel = (event: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    gesture.current = null;
  };

  const zoomBy = (factor: number) => setZoom((z) => zoomAt(z, z.s * factor, width, height));
  const interactive = zoom.s > 1 || Boolean(onHandleMove);

  return (
    <div className={`overflow-hidden rounded-lg border border-gray-200 bg-gray-100 ${className}`}>
      <svg
        ref={svg}
        role="img"
        aria-label={label}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        className="block h-auto max-h-[75dvh] w-full select-none"
        style={{ aspectRatio: `${width} / ${height}`, touchAction: interactive ? 'none' : 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <rect width={width} height={height} fill="#fff" />
        {src ? (
          <image href={src} width={width} height={height} preserveAspectRatio="none" />
        ) : (
          <text x={width / 2} y={height / 2} textAnchor="middle" fontSize={24 * unit} fill="#888">
            画像を読み込み中…
          </text>
        )}
        {children?.(unit)}
      </svg>
      {/* 拡大のボタンは画像の外に置く。図面の角に重なると、四隅やピンをタップできなくなるため */}
      <div className="flex flex-wrap items-center gap-1 border-t border-gray-200 bg-white p-1">
        <Button aria-label="拡大" variant="ghost" className="px-0 text-lg" onClick={() => zoomBy(1.6)}>
          ＋
        </Button>
        <Button aria-label="縮小" variant="ghost" className="px-0 text-lg" onClick={() => zoomBy(1 / 1.6)} disabled={zoom.s <= 1}>
          －
        </Button>
        {zoom.s > 1 ? (
          <Button variant="ghost" className="px-2 text-xs" onClick={() => setZoom(initialZoom(width, height))}>
            全体を表示
          </Button>
        ) : null}
        <span className="ml-auto px-2 text-xs text-gray-500">
          {zoom.s > 1 ? `${zoom.s.toFixed(1)}倍・ドラッグで移動` : '2本指やCtrl+ホイールでも拡大'}
        </span>
      </div>
    </div>
  );
}
