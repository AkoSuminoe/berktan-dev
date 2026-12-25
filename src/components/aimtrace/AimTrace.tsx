'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import * as stills from '@/lib/stills';
import SceneFrame from '@/components/three/SceneFrame';
import { attempts, COUNT, LENGTH, MOMENT, RATE } from './recording';
import type { Clock } from './AimTraceCanvas';

const AimTraceCanvas = dynamic(() => import('./AimTraceCanvas'), { ssr: false });

const W = 600;
const H = 72;

/** Speed over time as one filled shape. */
function strip(pick: number) {
  const { speed } = attempts[pick];
  let d = `M0 ${H}`;
  for (let i = 0; i < COUNT; i += 3) {
    const y = H - Math.min(1, Math.sqrt(speed[i] / 260)) * (H - 8);
    d += `L${((i / (COUNT - 1)) * W).toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}L${W} ${H}Z`;
}

export default function AimTrace() {
  const [pick, setPick] = useState(4);
  const [live, setLive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const clock = useRef<Clock>({ t: LENGTH, playing: false, flat: true });
  const bar = useRef<HTMLInputElement>(null);
  const done = useRef<SVGRectElement>(null);
  const line = useRef<SVGLineElement>(null);
  const time = useRef<HTMLSpanElement>(null);

  // The clock runs in the render loop; the strip is moved from there, not by
  // React, so nothing re-renders while it plays.
  const show = useCallback((t: number) => {
    const x = (t / LENGTH) * W;
    if (bar.current) bar.current.value = String(t);
    done.current?.setAttribute('width', x.toFixed(1));
    line.current?.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
    if (time.current) time.current.textContent = `${t.toFixed(2)} s`;
    setPlaying(clock.current.playing);
  }, []);

  const play = useCallback((from = 0) => {
    clock.current = { t: from, playing: true, flat: false };
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (!live) return;
    setPick(0);
    play();
  }, [live, play]);

  const a = attempts[pick];
  return (
    <div>
      <SceneFrame
        still={stills.aimtrace}
        alt="A small motion sensor sending a ribbon of movement through the air into a paper target, where it ends in a mark near the middle."
        sizes="(min-width: 1152px) 1104px, 100vw"
        className="aspect-[4/3] w-full sm:aspect-[2/1]"
        media="all"
        onLive={setLive}
      >
        {(scene) => <AimTraceCanvas pick={pick} clock={clock} onTick={show} {...scene} />}
      </SceneFrame>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">The sensor side.</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-dim sm:text-base">
            Alongside the website I built the Bluetooth data pipeline for AimTrace, an app that
            reads movement from an IMU. In target practice that movement is the lesson: how still
            the hold was, what the hand did at the very end, and where the mark landed.
          </p>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            {attempts.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={pick === i}
                aria-label={`Attempt ${i + 1}`}
                onClick={() => {
                  setPick(i);
                  if (live) play();
                }}
                className={`h-9 w-9 rounded-full text-sm tabular-nums transition-[transform,background-color,color] duration-200 ease-out-strong active:scale-[0.95] ${
                  pick === i ? 'bg-white text-abyss' : 'bg-white/[0.05] text-ink-dim hover:text-ink'
                }`}
              >
                {i + 1}
              </button>
            ))}
            {live && (
              <button
                type="button"
                onClick={() => {
                  const c = clock.current;
                  if (c.playing) {
                    c.playing = false;
                    setPlaying(false);
                  } else play(c.t >= LENGTH - 0.01 ? 0 : c.t);
                }}
                className="ml-auto inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-[transform,background-color] duration-200 ease-out-strong hover:bg-white/[0.06] active:scale-[0.97]"
              >
                {playing ? <Pause className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Play className="h-3.5 w-3.5" strokeWidth={1.5} />}
                {playing ? 'Pause' : 'Replay'}
              </button>
            )}
          </div>

          <div className="relative mt-4 rounded-2xl bg-white/[0.03] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus-within:shadow-[inset_0_0_0_1px_rgba(130,143,255,0.7)]">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[4.5rem] w-full" aria-hidden="true">
              <defs>
                <clipPath id="aim-done">
                  <rect ref={done} width={W} height={H} />
                </clipPath>
              </defs>
              <path d={strip(pick)} className="fill-white/[0.09]" />
              <path d={strip(pick)} clipPath="url(#aim-done)" className="fill-glow/70" />
              <rect x={((MOMENT - 0.2) / LENGTH) * W} width={(0.2 / LENGTH) * W} height={H} className="fill-white/10" />
              <line ref={line} transform={`translate(${W} 0)`} y2={H} className="stroke-ink" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            </svg>
            <input
              ref={bar}
              type="range"
              min={0}
              max={LENGTH}
              step={1 / RATE}
              defaultValue={LENGTH}
              aria-label="Position in the recording, in seconds"
              disabled={!live}
              onInput={(e) => {
                clock.current.t = Number(e.currentTarget.value);
                clock.current.playing = false;
                clock.current.flat = false;
              }}
              className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0 disabled:cursor-default"
            />
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 font-mono text-xs tabular-nums text-ink-dim sm:grid-cols-4">
            {[
              ['Hold', `${a.hold.toFixed(1)} mm`],
              ['Last 0.2 s', `${a.last.toFixed(1)} mm`],
              ['Ring', String(a.ring)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className="mt-1 text-ink">{v}</dd>
              </div>
            ))}
            <div>
              <dt>Time</dt>
              <dd className="mt-1 text-ink">
                <span ref={time}>{LENGTH.toFixed(2)} s</span>
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-ink-dim">
            Sample recording, made up for this page. This is my own drawing of the idea, not a
            screen from the app.
          </p>
        </div>
      </div>
    </div>
  );
}
