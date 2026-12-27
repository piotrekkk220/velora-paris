import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { SCENES } from '@/config';
import type { Frame, View } from './bridge';
import regular from '../cormorant-garamond-latin-wght-normal.woff2';
import italic from '../cormorant-garamond-latin-wght-italic.woff2';

function smooth(t: number, a: number, b: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

function showDrops(lens: HTMLDivElement, age: number, introWaterOpacity: number) {
  lens.hidden = age < 0;
  if (lens.hidden) return;
  Array.from(lens.children).forEach((drop, index) => {
    const node = drop as HTMLElement;
    const t = age - 0.06 - (index % 5) * 0.035;
    const slide = Math.max(0, t - 0.24);
    const speed = 0.52 + (index % 4) * 0.18;
    const opacity = smooth(t, 0, 0.14) * (1 - smooth(t, 1.18, 2.61));
    node.style.opacity = String(opacity * 0.84 * introWaterOpacity);
    node.style.transform =
      'translate3d(' +
      Math.sin(slide * 2 + index) * 6 * slide +
      'px,' +
      slide * slide * speed * 13 +
      'vh,0) scaleY(' +
      (1 + slide * 0.39) +
      ')';
  });
}

export default function ExperienceCanvas({
  request,
  onReady,
  onFinished,
}: {
  request: number;
  onReady: (ready: boolean) => void;
  onFinished: () => void;
}) {
  const [compact, setCompact] = useState(
    () => window.matchMedia('(max-width: 759px), (pointer: coarse)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(max-width: 759px), (pointer: coarse)');
    const update = () => setCompact(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const lens = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const send = useRef<() => void>(() => {});
  const spray = useRef(request);
  useEffect(() => {
    spray.current = request;
    send.current();
  }, [request]);
  useLayoutEffect(() => {
    const container = host.current!;
    const warmth = document.querySelector<HTMLElement>('.studio-warmth');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = matchMedia('(max-width: 759px), (pointer: coarse)');
    const sections = SCENES.map(({ id }) => document.getElementById(id)!);
    let stops: number[] = [];
    let worker: Worker | undefined;
    let local: Awaited<ReturnType<typeof import('./engine').createScene>> | undefined;
    let closed = false;
    let fallback = false;
    let width = 0,
      height = 0;
    function view(): View {
      const y = Math.max(0, window.scrollY);
      const next = stops.findIndex((stop) => stop > y);
      const i = next < 0 ? stops.length - 1 : Math.max(0, next - 1);
      const span = stops[i + 1] - stops[i];
      return {
        width,
        height,
        dpr: devicePixelRatio,
        compact: narrow.matches,
        reduced: motion.matches,
        request: spray.current,
        progress: span > 0 ? i + (y - stops[i]) / span : i,
      };
    }
    function sync() {
      if (worker) worker.postMessage({ view: view() });
      else local?.update(view());
    }
    function measure() {
      width = container.clientWidth;
      height = container.clientHeight;
      stops = sections.map((el) => el.getBoundingClientRect().top + window.scrollY);
      sync();
    }
    function frame(data: Frame) {
      if (closed) return;
      if (data.ready) onReady(true);
      if (data.finished) onFinished();
      if (data.warmth !== undefined && warmth) warmth.style.opacity = String(data.warmth);
      if (data.age !== undefined && lens.current) showDrops(lens.current, data.age, data.opacity ?? 1);
    }
    function attachCanvas() {
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'display:block;width:100%;height:100%';
      container.replaceChildren(canvas);
      return canvas;
    }
    async function startLocalCanvas() {
      if (closed || fallback) return;
      fallback = true;
      worker?.terminate();
      worker = undefined;
      try {
        const { createScene } = await import('./engine');
        if (closed) return;
        local = await createScene(attachCanvas(), frame);
        if (closed) local.dispose();
        else sync();
      } catch {
        if (!closed) onReady(false);
      }
    }
    measure();
    try {
      if (!HTMLCanvasElement.prototype.transferControlToOffscreen) throw new Error('No OffscreenCanvas');
      worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = (error) => {
        error.preventDefault();
        void startLocalCanvas();
      };
      worker.onmessage = ({ data }) => (data.failed ? void startLocalCanvas() : frame(data));
      const canvas = attachCanvas().transferControlToOffscreen();
      worker.postMessage(
        { canvas, view: view(), fonts: [regular, italic].map((url) => new URL(url, document.baseURI).href) },
        [canvas],
      );
    } catch {
      void startLocalCanvas();
    }
    send.current = sync;
    const observer = new ResizeObserver(measure);
    [container, ...sections].forEach((el) => observer.observe(el));
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', measure);
    motion.addEventListener('change', sync);
    narrow.addEventListener('change', sync);
    return () => {
      closed = true;
      observer.disconnect();
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', measure);
      motion.removeEventListener('change', sync);
      narrow.removeEventListener('change', sync);
      worker?.terminate();
      local?.dispose();
      send.current = () => {};
      container.replaceChildren();
    };
  }, [onReady, onFinished]);
  return (
    <>
      <div className="canvas-fixed" ref={host} aria-hidden="true" />
      <div
        className={compact ? 'water-lens water-lens-compact' : 'water-lens'}
        ref={lens}
        aria-hidden="true"
        hidden
      >
        {[
          [8, 66, 8],
          [16, 49, 15],
          [25, 75, 10],
          [35, 56, 24],
          [43, 27, 9],
          [48, 70, 6],
          [58, 42, 12],
          [66, 62, 18],
          [76, 34, 10],
          [87, 53, 24],
          [93, 70, 13],
          [71, 80, 8],
          [5, 83, 19],
          [97, 38, 7],
          [29, 33, 6],
          [84, 81, 8],
        ]
          .slice(0, compact ? 8 : 16)
          .map(([x, y, size], index) => (
            <span
              key={index}
              style={{ left: x + '%', top: y + '%', width: size, height: size * (0.85 + (index % 4) * 0.14) }}
            />
          ))}
      </div>
    </>
  );
}
