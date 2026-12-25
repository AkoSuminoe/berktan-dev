'use client';

import dynamic from 'next/dynamic';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import SceneFrame from '@/components/three/SceneFrame';
import { journey } from '@/lib/journey';
import * as stills from '@/lib/stills';

const JourneyCanvas = dynamic(() => import('./JourneyCanvas'), { ssr: false });

/*
 * The road so far. The list is ordinary text in ordinary flow, over a picture.
 * Once the model is up, the words leave the flow and hang in front of it: the
 * scene and the words are then moved by one number, the eased scroll position,
 * so a mouse wheel's steps never show in either. The section keeps its height,
 * so nothing around it shifts. It begins just under the fold on a phone, so it
 * loads a moment late and leaves the introduction alone. With reduced motion
 * the picture sits above a short list and nothing travels.
 */

/** How far each line of a card drifts per stop, in pixels: near things more. */
const DRIFT = [150, 210, 280];
export default function Journey() {
  const track = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [live, setLive] = useState(false);

  const at = useRef({ s: 0, on: false });
  const move = useCallback((s: number) => {
    at.current.s = s;
    const items = list.current?.children;
    if (!items || !at.current.on) return;
    // On a narrow screen a card has a back, so it moves in one piece.
    const loose = window.matchMedia('(min-width: 1024px)').matches;
    for (let i = 0; i < items.length; i++) {
      const card = items[i].firstElementChild as HTMLElement;
      const d = i - s;
      const far = Math.min(1, Math.max(0, (Math.abs(d) - 0.17) / 0.3));
      const seen = 1 - far * far * (3 - 2 * far);
      if (card.style.opacity === '0' && seen === 0) continue;
      card.style.opacity = seen.toFixed(3);
      // Slow while it is being read, then away.
      const go = d * (0.35 + Math.abs(d) * 1.3);
      const to = (px: number) => `translate3d(0, ${(go * px).toFixed(2)}px, 0)`;
      card.style.transform = loose ? '' : to(120);
      for (let n = 0; n < card.children.length; n++) {
        (card.children[n] as HTMLElement).style.transform = loose ? to(DRIFT[n]) : '';
      }
    }
  }, []);

  // Before the paint that takes the list out of the flow, and back to plain
  // text if the scene goes away.
  useLayoutEffect(() => {
    at.current.on = live;
    if (live) move(at.current.s);
    else list.current?.querySelectorAll<HTMLElement>('[style]').forEach((el) => el.removeAttribute('style'));
  }, [live, move]);

  return (
    <section
      ref={track}
      aria-labelledby="road"
      data-live={live || undefined}
      style={{ '--stops': journey.length } as React.CSSProperties}
      className="journey relative"
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden motion-reduce:static motion-reduce:h-[52svh]">
        <SceneFrame still={stills.journey} alt="" sizes="100vw" fit="cover" className="journey-view h-full" media="(min-width: 0px)" after={1200} onLive={setLive}>
          {(props) => <JourneyCanvas {...props} track={track} onMove={move} />}
        </SceneFrame>
      </div>
      <div className="journey-words relative mx-auto -mt-[100svh] max-w-6xl px-4 sm:px-6 motion-reduce:mt-0">
        <h2 id="road" className="sr-only">
          The road so far
        </h2>
        <ol ref={list}>
          {journey.map((stop) => (
            <li
              key={stop.id}
              className="flex min-h-[100svh] items-end pb-28 lg:items-center lg:pb-0 motion-reduce:min-h-0 motion-reduce:py-8"
            >
              <div className="journey-card w-full max-w-md max-lg:rounded-[1.75rem] max-lg:p-6">
                <p className="text-sm text-ink-dim">
                  <span className="font-medium text-ink">{stop.place}</span>
                  <span className="ml-3 tabular-nums">{stop.when}</span>
                </p>
                <h3 className="mt-3 text-3xl font-semibold tracking-tighter text-ink text-balance sm:text-4xl lg:text-5xl">
                  {stop.title}
                </h3>
                <p className="mt-4 text-base leading-relaxed text-ink-dim sm:text-lg">{stop.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
