'use client';

import { useEffect, useRef, useState } from 'react';
import GlassCard from '@/components/GlassCard';
import Toggle from '@/components/ui/Toggle';

/*
 * A load test you can play with. Requests rain on a row of pods; the row grows
 * and shrinks by the rule Kubernetes' Horizontal Pod Autoscaler uses:
 *
 *   wanted = ceil(pods x measured / target)
 *
 * It is a toy with made-up numbers and a clock that runs fast. It is not the
 * autoscaler from the final year project, and says nothing about its results.
 */
const MAX = 10;
/** Requests one pod finishes in a second. */
const EACH = 8;
const TARGET = 0.7;
const START = 1.1;
const QUEUE = 10;

type Pod = { queue: number; busy: number; age: number; x: number; leaving: boolean; flash: number };
type Ball = { x: number; y: number; vx: number; vy: number; pod: Pod | null; lost: boolean; age: number };

const fresh = (): Pod => ({ queue: 0, busy: 0, age: 0, x: 0.5, leaving: false, flash: 0 });

export default function LoadTest() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [traffic, setTraffic] = useState(10);
  const [auto, setAuto] = useState(true);
  const [spike, setSpike] = useState(false);
  const [stats, setStats] = useState({ pods: 2, cpu: 0, lost: 0 });
  const input = useRef({ traffic, auto, spike: 0 });
  input.current.traffic = traffic;
  input.current.auto = auto;

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext('2d');
    if (!el || !g) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let [w, h] = [0, 0];
    const pods: Pod[] = [fresh(), fresh()];
    pods.forEach((p) => (p.age = 9));
    const balls: Ball[] = [];
    let [frame, last, owed, check, low, turn, lost, told] = [0, 0, 0, 0, 0, 0, 0, 0];

    const size = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const take = (p: Pod) => {
      if (p.queue < QUEUE) {
        p.queue++;
        return true;
      }
      lost++;
      p.flash = 1;
      return false;
    };

    const step = (dt: number) => {
      const spiking = input.current.spike > 0;
      input.current.spike = Math.max(0, input.current.spike - dt);
      if (spiking && !input.current.spike) setSpike(false);
      const rate = Math.min(90, input.current.traffic * (spiking ? 3.5 : 1));
      const open = pods.filter((p) => !p.leaving && p.age > START);

      owed += rate * dt;
      while (owed >= 1) {
        owed--;
        const pod = open[turn++ % open.length];
        if (calm.matches) take(pod);
        else balls.push({ x: w / 2 + (Math.random() - 0.5) * 16, y: 34, vx: 0, vy: 40 + Math.random() * 50, pod, lost: false, age: 0 });
      }

      for (const p of pods) {
        p.age += dt;
        p.flash = Math.max(0, p.flash - dt * 3);
        const did = p.age > START ? Math.min(p.queue, EACH * dt) : 0;
        p.queue -= did;
        p.busy += (did / (EACH * dt) - p.busy) * Math.min(1, dt * 1.4);
      }
      // Pods that are leaving finish what they have first.
      for (let i = pods.length - 1; i >= 0; i--) {
        if (pods[i].leaving && pods[i].queue < 0.05 && !balls.some((b) => b.pod === pods[i])) pods.splice(i, 1);
      }

      check += dt;
      if (check > 1.5) {
        check = 0;
        const n = open.length;
        // Asked for, not just served: a full queue counts as more than busy.
        const measured = open.reduce((a, p) => a + p.busy + p.queue / QUEUE, 0) / n;
        const ratio = measured / TARGET;
        const wanted = Math.max(1, Math.min(MAX, Math.ceil(n * ratio)));
        const coming = pods.some((p) => p.age <= START);
        if (input.current.auto && !coming && Math.abs(ratio - 1) > 0.1) {
          if (wanted > n) {
            low = 0;
            while (pods.filter((p) => !p.leaving).length < wanted) pods.push(fresh());
          } else if (wanted < n && ++low > 2) {
            // Slow to let go, so a dip does not undo a rise.
            low = 0;
            open[n - 1].leaving = true;
          }
        } else low = 0;
      }

      const gap = w / (pods.length + 1);
      pods.forEach((p, i) => {
        const goal = gap * (i + 1);
        p.x = p.age < 0.05 && p.x === 0.5 ? goal : p.x + (goal - p.x) * Math.min(1, dt * 7);
      });

      const top = h - 96;
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.age += dt;
        b.vy += 760 * dt;
        if (b.pod && !b.lost) b.x += (b.pod.x - b.x) * Math.min(1, dt * (3 + b.age * 9));
        else b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.pod && !b.lost && b.y > top) {
          if (take(b.pod)) balls.splice(i, 1);
          else {
            b.lost = true;
            b.vy = -260 - Math.random() * 120;
            b.vx = (Math.random() - 0.5) * 300;
          }
        } else if (b.y > h + 10) balls.splice(i, 1);
      }

      told += dt;
      if (told > 0.25) {
        told = 0;
        setStats({
          pods: pods.filter((p) => !p.leaving).length,
          cpu: Math.round((open.reduce((a, p) => a + p.busy, 0) / open.length) * 100),
          lost,
        });
      }
    };

    const draw = () => {
      g.clearRect(0, 0, w, h);
      const [top, tall] = [h - 96, 72];
      g.fillStyle = 'rgba(255,255,255,.09)';
      g.beginPath();
      g.roundRect(w / 2 - 34, 18, 68, 12, 6);
      g.fill();
      const wide = Math.min(74, w / (pods.length + 1) - 6);
      for (const p of pods) {
        const up = Math.min(1, p.age / START);
        const load = Math.min(1, p.busy * 0.6 + (p.queue / QUEUE) * 0.4);
        const hot = Math.max(0, (p.queue / QUEUE - 0.35) / 0.65);
        g.globalAlpha = p.leaving ? 0.35 : 0.35 + up * 0.65;
        g.fillStyle = 'rgba(255,255,255,.045)';
        g.strokeStyle = p.flash > 0 ? `rgba(255,96,70,${0.4 + p.flash * 0.6})` : 'rgba(255,255,255,.2)';
        g.lineWidth = 1.25;
        g.beginPath();
        g.roundRect(p.x - wide / 2, top, wide, tall, 14);
        g.fill();
        g.stroke();
        const fill = up < 1 ? up * 10 : 10 + load * (tall - 18);
        g.fillStyle = `rgb(${130 + hot * 125},${143 - hot * 55},${255 - hot * 190})`;
        g.globalAlpha *= up < 1 ? 0.35 : 0.9;
        g.beginPath();
        g.roundRect(p.x - wide / 2 + 4, top + tall - 4 - fill, wide - 8, fill, 10);
        g.fill();
        g.globalAlpha = 1;
      }
      for (const b of balls) {
        g.fillStyle = b.lost ? '#ff6046' : '#e9ebff';
        g.beginPath();
        g.arc(b.x, b.y, 2.6, 0, 7);
        g.fill();
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (dt > 0) step(dt);
      draw();
      frame = requestAnimationFrame(loop);
    };

    size();
    draw();
    const fit = new ResizeObserver(size);
    fit.observe(el);
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    });
    seen.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      fit.disconnect();
      seen.disconnect();
    };
  }, []);

  return (
    <GlassCard>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:gap-12">
        <div className="flex flex-col">
          <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Break my cluster</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-dim sm:text-base">
            Every dot is a request. Send too many and pods start dropping them, until the autoscaler
            notices and adds more. Same rule as in Kubernetes, with invented numbers and a faster clock.
          </p>
          <label className="mt-7 flex items-center gap-4 text-sm text-ink-dim">
            Traffic
            <input
              type="range"
              min={2}
              max={40}
              value={traffic}
              onChange={(e) => setTraffic(Number(e.target.value))}
              className="slider min-w-0 flex-1"
            />
            <span className="w-14 text-right tabular-nums text-ink">{traffic} / s</span>
          </label>
          <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-4">
            <button
              type="button"
              disabled={spike}
              onClick={() => {
                input.current.spike = 6;
                setSpike(true);
              }}
              className="rounded-full bg-white px-5 py-2.5 text-sm font-medium text-abyss transition-[transform,opacity] duration-200 ease-out-strong active:scale-[0.97] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 focus-visible:ring-offset-4 focus-visible:ring-offset-abyss"
            >
              Send a spike
            </button>
            <Toggle on={auto} onChange={setAuto}>
              Autoscaler
            </Toggle>
          </div>
          <dl className="mt-8 grid grid-cols-3 gap-4 lg:mt-auto lg:pt-8">
            {[
              ['Pods', stats.pods],
              ['Busy', `${stats.cpu}%`],
              ['Dropped', stats.lost],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-dim">{k}</dt>
                <dd className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${k === 'Dropped' && stats.lost ? 'text-[#ff7a62]' : 'text-ink'}`}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <canvas
          ref={canvas}
          role="img"
          aria-label="Requests falling into a row of pods that grows and shrinks with the traffic."
          className="h-64 w-full rounded-2xl bg-black/30 sm:h-80"
        />
      </div>
    </GlassCard>
  );
}
