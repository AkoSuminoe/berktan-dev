'use client';

import dynamic from 'next/dynamic';
import { useRef } from 'react';
import SceneFrame from '@/components/three/SceneFrame';
import { journey } from '@/lib/journey';
import * as stills from '@/lib/stills';

const JourneyCanvas = dynamic(() => import('./JourneyCanvas'), { ssr: false });

/*
 * The road so far. The list is ordinary text in ordinary flow; the model
 * stands still behind it and moves on as the list goes by. It begins just under
 * the fold on a phone, so it loads a moment late and leaves the introduction
 * alone. With reduced motion the picture sits above a short list and nothing
 * travels.
 */
export default function Journey() {
  const track = useRef<HTMLElement>(null);
  return (
    <section ref={track} aria-labelledby="road" className="journey relative">
      <div className="sticky top-0 h-[100svh] overflow-hidden motion-reduce:static motion-reduce:h-[52svh]">
        <SceneFrame still={stills.journey} alt="" sizes="100vw" fit="cover" className="journey-view h-full" media="(min-width: 0px)" after={1200}>
          {(props) => <JourneyCanvas {...props} track={track} />}
        </SceneFrame>
      </div>
      <div className="relative mx-auto -mt-[100svh] max-w-6xl px-4 sm:px-6 motion-reduce:mt-0">
        <h2 id="road" className="sr-only">
          The road so far
        </h2>
        <ol>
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
