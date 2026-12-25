'use client';

import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';

/* Degrees a card turns at full speed, and the speed (px/s) that counts as full. */
const TILT = 9;
const FULL = 1700;
/* How far a mouse may wander before a press becomes a drag. */
const SLOP = 6;

/*
 * A row of cards that moves like something with weight. It is an ordinary
 * scroll container, so touch, trackpad, keyboard and shift-wheel all belong to
 * the browser; the only things added are dragging with a mouse and a lean that
 * follows how fast the row is moving, whoever is moving it.
 */
export default function Rail({
  header,
  label,
  children,
}: {
  header: ReactNode;
  label: string;
  children: ReactNode;
}) {
  const row = useRef<HTMLUListElement>(null);
  const reduce = useReducedMotion();
  const [ends, setEnds] = useState({ start: true, end: false });
  const drag = useRef<{
    id: number;
    x: number;
    from: number;
    moved: boolean;
    trail: { x: number; t: number }[];
  } | null>(null);
  const glide = useRef(0);
  const swallow = useRef(false);

  const stops = useCallback(() => {
    const el = row.current;
    if (!el) return [];
    const max = el.scrollWidth - el.clientWidth;
    const lead = (el.children[0] as HTMLElement).offsetLeft;
    return Array.from(el.children, (c) =>
      Math.min(max, (c as HTMLElement).offsetLeft - lead)
    );
  }, []);

  /* A critically damped spring on the scroll position, taking over at whatever
     speed the hand left it. Snapping is off until it lands, or the browser
     would fight every frame. */
  const glideTo = useCallback(
    (target: number, velocity = 0) => {
      const el = row.current;
      if (!el) return;
      cancelAnimationFrame(glide.current);
      if (reduce) {
        el.style.scrollSnapType = '';
        el.scrollLeft = target;
        return;
      }
      el.style.scrollSnapType = 'none';
      let x = el.scrollLeft - target;
      let v = velocity;
      let last = performance.now();
      const w = 9;
      const step = (now: number) => {
        const dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        const e = Math.exp(-w * dt);
        const j = (v + w * x) * dt;
        v = (v - w * j) * e;
        x = (x + j) * e;
        if (Math.abs(x) < 0.5 && Math.abs(v) < 8) {
          el.scrollLeft = target;
          el.style.scrollSnapType = '';
          return;
        }
        el.scrollLeft = target + x;
        glide.current = requestAnimationFrame(step);
      };
      glide.current = requestAnimationFrame(step);
    },
    [reduce]
  );

  const nudge = (direction: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    const all = stops();
    const here = el.scrollLeft;
    const next =
      direction === 1
        ? all.find((s) => s > here + 8)
        : all.filter((s) => s < here - 8).pop();
    if (next !== undefined) glideTo(next);
  };

  /* The lean. Runs only while something is moving. */
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let frame = 0;
    let last = 0;
    let pos = el.scrollLeft;
    let lean = 0;
    let speed = 0;

    const sync = () => {
      const max = el.scrollWidth - el.clientWidth;
      const next = { start: el.scrollLeft < 4, end: el.scrollLeft > max - 4 };
      setEnds((was) =>
        was.start === next.start && was.end === next.end ? was : next
      );
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const want = Math.max(-1, Math.min(1, (el.scrollLeft - pos) / dt / FULL));
      pos = el.scrollLeft;
      // Slightly underdamped, so the cards settle rather than stop.
      speed += ((want - lean) * 190 - speed * 19) * Math.min(dt, 0.02);
      lean += speed * Math.min(dt, 0.02);
      const still = Math.abs(lean) < 0.002 && Math.abs(speed) < 0.02 && want === 0;
      for (const card of Array.from(el.children)) {
        (card as HTMLElement).style.transform = still
          ? ''
          : `perspective(1100px) rotateY(${(-lean * TILT).toFixed(3)}deg) scale(${(1 - Math.abs(lean) * 0.03).toFixed(4)})`;
      }
      frame = still ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      sync();
      if (reduce || frame) return;
      last = performance.now() - 16;
      frame = requestAnimationFrame(step);
    };

    sync();
    el.addEventListener('scroll', wake, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', wake);
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(glide.current);
      for (const card of Array.from(el.children)) (card as HTMLElement).style.transform = '';
    };
  }, [reduce]);

  const down = (e: PointerEvent<HTMLUListElement>) => {
    cancelAnimationFrame(glide.current);
    swallow.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      from: e.currentTarget.scrollLeft,
      moved: false,
      trail: [{ x: e.clientX, t: e.timeStamp }],
    };
  };
  const move = (e: PointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const el = e.currentTarget;
    if (!d.moved) {
      if (Math.abs(e.clientX - d.x) < SLOP) return;
      d.moved = true;
      // Start from here, so crossing the threshold does not jump.
      d.x = e.clientX;
      el.setPointerCapture(e.pointerId);
      el.style.scrollSnapType = 'none';
      el.dataset.dragging = 'true';
    }
    el.scrollLeft = d.from - (e.clientX - d.x);
    d.trail.push({ x: e.clientX, t: e.timeStamp });
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > 90) d.trail.shift();
  };
  const up = (e: PointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    drag.current = null;
    const el = e.currentTarget;
    delete el.dataset.dragging;
    if (!d?.moved) {
      // Pressing may have caught it mid-glide; let it find a resting place.
      if (el.style.scrollSnapType === 'none') settle(el, 0);
      return;
    }
    swallow.current = true;
    const first = d.trail[0];
    const lastPoint = d.trail[d.trail.length - 1];
    const dt = (lastPoint.t - first.t) / 1000;
    const resting = e.timeStamp - lastPoint.t > 80;
    settle(el, resting || dt <= 0 ? 0 : -(lastPoint.x - first.x) / dt);
  };
  /* Where the throw would have come to rest, then the card nearest to that. */
  const settle = (el: HTMLElement, velocity: number) => {
    const landing = el.scrollLeft + velocity * 0.32;
    const all = stops();
    if (!all.length) return;
    glideTo(
      all.reduce((a, b) => (Math.abs(b - landing) < Math.abs(a - landing) ? b : a)),
      velocity
    );
  };

  const arrow =
    'flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.045] text-ink shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.05)] transition-[transform,opacity,background-color] duration-200 ease-out-strong hover:bg-white/[0.09] active:scale-[0.94] active:duration-[120ms] disabled:opacity-30 disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60';

  return (
    <>
      <div className="mx-auto flex max-w-6xl items-end justify-between gap-6 px-4 sm:px-6">
        {header}
        <div className="hidden shrink-0 gap-2 sm:flex">
          <button type="button" aria-label="Previous project" disabled={ends.start} onClick={() => nudge(-1)} className={arrow}>
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button type="button" aria-label="Next project" disabled={ends.end} onClick={() => nudge(1)} className={arrow}>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <ul
        ref={row}
        aria-label={label}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (!swallow.current) return;
          swallow.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
        className="rail mt-6 flex gap-5 overflow-x-auto py-8"
      >
        {Children.map(children, (child) => (
          <li className="w-[min(33rem,84vw)] shrink-0">{child}</li>
        ))}
      </ul>
    </>
  );
}
