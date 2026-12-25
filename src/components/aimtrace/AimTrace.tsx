'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Crosshair, Pause, Play } from 'lucide-react';
import * as stills from '@/lib/stills';
import SceneFrame from '@/components/three/SceneFrame';
import { Range, type Shot } from './range';
import { attempts } from './recording';

const AimTraceCanvas = dynamic(() => import('./AimTraceCanvas'), { ssr: false });

const sample: Shot[] = attempts.map(({ mark, hold, last, ring }) => ({ ...mark, hold, last, ring }));

/*
 * The practice range: it runs by itself, and anyone can take a shot. Numbers
 * under it are read from the movement that was just made, by the same sums
 * for the sample attempts and for the visitor's own.
 */
export default function AimTrace() {
  const [shots, setShots] = useState<Shot[]>(sample);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [range] = useState(
    () =>
      // Called when the shot has reached the phone, not when it is fired.
      new Range((_, all) => setShots(all))
  );
  useEffect(() => {
    if (live) setShots([]);
    else setShots(sample);
  }, [live]);

  const shot = shots[shots.length - 1];
  return (
    <div>
      {/* Pressing the scene also ends a pause. */}
      <div onClick={() => setPaused(range.paused)}>
        <SceneFrame
          still={stills.aimtrace}
          tall={stills.aimtraceTall}
          alt="A gloved hand aims a pistol at a paper target. A small sensor under the barrel sends the movement to a phone, which draws the path of the aim and the angle of the hand."
          sizes="(min-width: 1152px) 1104px, 100vw"
          className="aim-view aspect-[5/7] w-full sm:aspect-[2/1]"
          media="all"
          onLive={setLive}
        >
          {(scene) => <AimTraceCanvas range={range} {...scene} />}
        </SceneFrame>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">The sensor side.</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-dim sm:text-base">
            Alongside the website I built the Bluetooth data pipeline for AimTrace, an app that
            reads movement from an IMU. In target practice that movement is the lesson: how still
            the hold was, what the hand did at the very end, and where the mark landed.
          </p>
        </div>

        <div>
          {live && (
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  range.fireHere();
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-abyss transition-transform duration-[160ms] ease-out-strong active:scale-[0.97]"
              >
                <Crosshair aria-hidden className="h-4 w-4" strokeWidth={1.75} />
                Take a shot
              </button>
              <button
                type="button"
                onClick={() => {
                  range.paused = !paused;
                  setPaused(!paused);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-[transform,background-color] duration-[160ms] ease-out-strong hover:bg-white/[0.06] active:scale-[0.97]"
              >
                {paused ? <Play aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Pause aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />}
                {paused ? 'Play' : 'Pause'}
              </button>
              <p className="basis-full text-sm text-ink-dim">
                <span className="[@media(pointer:coarse)]:hidden">Or aim with the mouse and click.</span>
                <span className="hidden [@media(pointer:coarse)]:inline">Or tap where the shot should go.</span>
              </p>
            </div>
          )}

          <dl className="grid grid-cols-3 gap-x-6">
            {[
              ['Ring', shot ? String(shot.ring) : '–'],
              ['Hold', shot ? `${shot.hold.toFixed(1)} mm` : '–'],
              ['Last 0.2 s', shot ? `${shot.last.toFixed(1)} mm` : '–'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-ink-dim">{k}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 text-[13px] leading-relaxed text-ink-dim">
            Hold is how far the aim drifted in the second before the shot, last 0.2 s how far it
            moved while the trigger went. Simulated movement, made up for this page. This is my own
            drawing of the idea, not a screen from the app.
          </p>
        </div>
      </div>
    </div>
  );
}
