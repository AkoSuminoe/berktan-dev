'use client';

import { useEffect, useId, useRef } from 'react';

/* Points round the pill. Each one carries a strand of the liquid. */
const N = 46;

type Strand = { x: number; y: number; nx: number; ny: number; lag: number; phase: number };

/* The pill's outline, walked at even steps, with the way out at each point. */
function outline(w: number, h: number): Strand[] {
  const r = h / 2;
  const flat = Math.max(w - h, 0);
  const total = 2 * flat + 2 * Math.PI * r;
  return Array.from({ length: N }, (_, i) => {
    let s = (i / N) * total;
    let x: number, y: number, nx: number, ny: number;
    if (s < flat) [x, y, nx, ny] = [r + s, 0, 0, -1];
    else if ((s -= flat) < Math.PI * r) {
      const a = -Math.PI / 2 + s / r;
      [nx, ny] = [Math.cos(a), Math.sin(a)];
      [x, y] = [r + flat + nx * r, r + ny * r];
    } else if ((s -= Math.PI * r) < flat) [x, y, nx, ny] = [r + flat - s, h, 0, 1];
    else {
      const a = Math.PI / 2 + (s - flat) / r;
      [nx, ny] = [Math.cos(a), Math.sin(a)];
      [x, y] = [r + nx * r, r + ny * r];
    }
    // Uneven on purpose: some strands run well ahead of their neighbours.
    const n = Math.sin(i * 12.9898) * 43758.5453;
    const noise = n - Math.floor(n);
    return { x, y, nx, ny, lag: noise * noise * 0.62, phase: noise * 6.28 };
  });
}

/* A closed curve through the midpoints, so no strand ever ends in a corner. */
function closed(pts: number[][]) {
  const mid = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  let d = `M${mid(pts[N - 1], pts[0])}`;
  for (let i = 0; i < N; i++) {
    d += `Q${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mid(pts[i], pts[(i + 1) % N])}`;
  }
  return d + 'Z';
}

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

/*
 * Black liquid that creeps in from the edge of a button, reaches for the
 * cursor and closes over it. Put it first inside an element marked data-goo.
 *
 * Inside a card that is one big link, hovering the card wakes the liquid at
 * the rim and only the button itself is swallowed. Nothing runs until then,
 * and the loop stops as soon as the liquid has drained.
 */
export default function Goo() {
  const svg = useRef<SVGSVGElement>(null);
  // Every button needs a shade of its own: the light follows its own cursor.
  const id = `goo${useId().replace(/\W/g, '')}`;

  useEffect(() => {
    const el = svg.current;
    const pill = el?.closest<HTMLElement>('[data-goo]');
    if (!el || !pill) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const link = pill.closest<HTMLElement>('a, button') ?? pill;
    const [body, rim] = Array.from(el.querySelectorAll('path'));
    const shade = el.querySelector('radialGradient')!;

    let strands: Strand[] = [];
    let w = 0;
    let h = 0;
    let frame = 0;
    let last = 0;
    let time = 0;
    let cover = 0;
    let target = 0;
    const at = { x: 0, y: 0 };
    const to = { x: 0, y: 0 };

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      time += dt;
      cover = damp(cover, target, target > cover ? 3.4 : 7, dt);
      at.x = damp(at.x, to.x, 13, dt);
      at.y = damp(at.y, to.y, 13, dt);

      if (target === 0 && cover < 0.012) {
        cover = 0;
        frame = 0;
        body.setAttribute('d', '');
        rim.setAttribute('d', '');
        return;
      }

      const hole: number[][] = [];
      const skin: number[][] = [];
      for (const s of strands) {
        const far = Math.min(Math.hypot(s.x - at.x, s.y - at.y) / w, 1);
        const wave = Math.sin(time * 3.1 + s.phase) * 0.05;
        let k = Math.min(Math.max(cover * 2.35 - s.lag - far * 0.7 + wave * (1 - cover), 0), 1);
        k = k * k * (3 - 2 * k);
        hole.push([s.x + (at.x - s.x) * k, s.y + (at.y - s.y) * k]);
        // It bulges past the edge too, most where the cursor is.
        // Heavy strands sag off the bottom and are drawn back up.
        const drip = s.ny > 0.5 && s.lag > 0.2 ? s.lag * 11 * (0.55 + 0.45 * Math.sin(time * 1.7 + s.phase * 3)) : 0;
        const out = cover * (1.2 + drip + Math.sin(time * 2.3 + s.phase * 2) * 1.1 + (1 - far) * (1 - s.lag) * 3.4);
        skin.push([s.x + s.nx * out, s.y + s.ny * out]);
      }
      const inner = closed(hole);
      const outer = closed(skin);
      body.setAttribute('d', outer + inner);
      rim.setAttribute('d', cover > 0.93 ? outer : outer + inner);
      shade.setAttribute('cx', at.x.toFixed(1));
      shade.setAttribute('cy', at.y.toFixed(1));
      frame = requestAnimationFrame(draw);
    };

    const aim = (x: number, y: number, jump = false) => {
      to.x = Math.min(Math.max(x, h * 0.3), w - h * 0.3);
      to.y = Math.min(Math.max(y, h * 0.3), h * 0.7);
      if (jump && !frame) Object.assign(at, to);
    };
    const set = (level: number) => {
      target = level;
      pill.toggleAttribute('data-covered', level === 1);
      if (level > 0 && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    const measure = () => {
      if (frame && w === pill.offsetWidth) return;
      w = pill.offsetWidth;
      h = pill.offsetHeight;
      strands = outline(w, h);
      shade.setAttribute('r', String(w * 0.75));
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && event.type !== 'pointerdown') return;
      measure();
      const box = pill.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      aim(x, y, true);
      const inside = link === pill || (x > -8 && y > -8 && x < box.width + 8 && y < box.height + 8);
      set(inside ? 1 : 0.3);
    };
    const drain = () => set(link.matches(':focus-visible') ? 1 : 0);
    const focus = () => {
      if (!link.matches(':focus-visible')) return;
      measure();
      aim(w / 2, h / 2, true);
      set(1);
    };

    link.addEventListener('pointerenter', follow);
    link.addEventListener('pointermove', follow);
    link.addEventListener('pointerdown', follow);
    link.addEventListener('pointerleave', drain);
    link.addEventListener('pointercancel', drain);
    link.addEventListener('focus', focus);
    link.addEventListener('blur', drain);
    return () => {
      cancelAnimationFrame(frame);
      link.removeEventListener('pointerenter', follow);
      link.removeEventListener('pointermove', follow);
      link.removeEventListener('pointerdown', follow);
      link.removeEventListener('pointerleave', drain);
      link.removeEventListener('pointercancel', drain);
      link.removeEventListener('focus', focus);
      link.removeEventListener('blur', drain);
    };
  }, []);

  return (
    <svg ref={svg} aria-hidden="true" className="goo">
      <defs>
        <radialGradient id={id} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#34376b" />
          <stop offset="0.35" stopColor="#15162a" />
          <stop offset="1" stopColor="#06060a" />
        </radialGradient>
      </defs>
      <path fillRule="evenodd" fill={`url(#${id})`} />
      <path className="goo-rim" />
    </svg>
  );
}
