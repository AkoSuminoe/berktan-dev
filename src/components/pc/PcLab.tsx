'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import * as stills from '@/lib/stills';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCanRender3d } from '@/components/three/gate';
import HoldButton from '@/components/ui/HoldButton';
import PillTabs from '@/components/ui/PillTabs';
import Toggle from '@/components/ui/Toggle';
import { pcParts } from '@/lib/pc-parts';
import type { Mood } from './PcCanvas';

const PcCanvas = dynamic(() => import('./PcCanvas'), { ssr: false });

const MOODS = [
  { value: 'lavender', label: 'Lavender' },
  { value: 'ice', label: 'Ice' },
  { value: 'sunset', label: 'Sunset' },
  { value: 'spectrum', label: 'Spectrum' },
] as const satisfies readonly { value: Mood; label: string }[];

const ALT =
  'A black desktop PC with a glass side: a liquid cooler, two sticks of memory, a large graphics card and five case fans.';

/*
 * The desktop. The list on the right is the content and is complete without
 * the picture; the machine is what you get to do with it.
 */
export default function PcLab() {
  const able = useCanRender3d();
  const box = useRef<HTMLDivElement>(null);
  const [close, setClose] = useState(false);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood>('lavender');
  const [air, setAir] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setClose(true);
        io.disconnect();
      },
      { rootMargin: '300px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const onLost = useCallback(() => {
    setLost(true);
    setReady(false);
  }, []);
  const pick = useCallback(
    (id: string) => setPicked((was) => (was === id ? null : id)),
    []
  );

  const live = able && close && !lost;
  const shown = live && ready;

  return (
    <section aria-labelledby="pc-title" className="pt-10 sm:pt-14">
      <div className="mx-auto grid max-w-[84rem] items-center gap-x-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div>
          <div
            ref={box}
            className="relative -mx-4 aspect-[6/5] sm:mx-0 lg:aspect-[8/7] lg:max-h-[78svh] lg:w-full"
          >
            {/* Lit where it can only be looked at, off where it is yours to
                switch on. The hidden one is lazy, so it is never fetched. */}
            <Image
              src={stills.pcOn}
              alt={ALT}
              fill
              sizes="100vw"
              className="object-contain lg:hidden lg:motion-reduce:block"
            />
            <Image
              src={stills.pcOff}
              alt={ALT}
              fill
              sizes="820px"
              className={`hidden object-contain transition-opacity duration-500 ease-out-strong lg:block lg:motion-reduce:hidden ${shown ? 'opacity-0' : ''}`}
            />
            {live && (
              <div
                aria-hidden="true"
                className={`absolute inset-0 cursor-pointer transition-opacity [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent),linear-gradient(transparent,#000_5%,#000_95%,transparent)] [mask-composite:intersect] duration-500 ease-out-strong ${shown ? '' : 'opacity-0'}`}
              >
                <PcCanvas
                  on={on}
                  open={open}
                  mood={mood}
                  air={air}
                  picked={picked}
                  onPick={pick}
                  onReady={onReady}
                  onLost={onLost}
                />
              </div>
            )}
          </div>
          {/* The row keeps its height before the controls arrive, or the list
              beside it, which is centred on this column, would jump. */}
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4 pt-2 lg:min-h-[3.25rem] lg:motion-reduce:min-h-0">
            {live && (
              <>
              <HoldButton disabled={!shown} onConfirm={() => setOn((v) => !v)}>
                {on ? 'Hold to power off' : 'Hold to power on'}
              </HoldButton>
              <Toggle
                on={open}
                disabled={!shown}
                onChange={(next) => {
                  setOpen(next);
                  setPicked(null);
                }}
              >
                Take it apart
              </Toggle>
              <Toggle
                on={air}
                disabled={!shown}
                onChange={(next) => {
                  setAir(next);
                  // Nothing moves with the fans off or the case in pieces.
                  if (next) {
                    setOn(true);
                    setOpen(false);
                    setPicked(null);
                  }
                }}
              >
                Show the air
              </Toggle>
              </>
            )}
          </div>
          <div className="hidden flex-col items-center gap-3 pt-4 lg:flex lg:min-h-[5.75rem] lg:motion-reduce:hidden">
            {live && (
              <>
                <PillTabs label="Colour of the lights" options={MOODS} value={mood} onChange={(next) => { setMood(next); setOn(true); }} />
                <p aria-live="polite" className="max-w-md text-center text-sm text-ink-dim">
                  {air && 'Cool air comes up through the floor and leaves warm through the radiator. A drawing, not a measurement.'}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="pt-12 lg:pt-0">
          <h2
            id="pc-title"
            className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
          >
            My desktop.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-dim sm:text-base">
            What I build and test on.
            {live && ' Pick a part to pull it out.'}
          </p>
          <ul className="mt-6">
            {pcParts.map((part) => {
              const active = picked === part.id;
              const words = (
                <>
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="text-sm font-medium text-ink">{part.name}</span>
                    <span className="text-xs text-ink-dim">{part.kind}</span>
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-dim">
                    {part.note}
                  </span>
                </>
              );
              return (
                <li key={part.id}>
                  {live ? (
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setOpen(false);
                        pick(part.id);
                      }}
                      className={`-mx-4 block w-[calc(100%+2rem)] rounded-2xl px-4 py-2.5 text-left transition-[background-color,transform] duration-200 ease-out-strong active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 ${
                        active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      {words}
                    </button>
                  ) : (
                    <div className="py-2.5">{words}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
