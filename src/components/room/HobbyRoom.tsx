'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import * as stills from '@/lib/stills';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { hobbies } from '@/lib/hobbies';
import { useCanRender3d } from '@/components/three/gate';
import { setSound } from './audio';
import Controls from './Controls';
import type { RoomHandle } from './RoomCanvas';
import { stations, type StationId } from './stations';

const RoomCanvas = dynamic(() => import('./RoomCanvas'), { ssr: false });

const nameOf = (id: StationId) => hobbies.find((h) => h.id === id)!.name;

const DEFAULTS: Record<string, number | string> = { side: 0, top: 0 };
for (const s of stations) for (const c of s.controls ?? []) if ('value' in c) DEFAULTS[c.id] = c.value;

const PILL =
  'rounded-full px-4 py-2 text-sm transition-[transform,background-color,color] duration-200 ease-out-strong active:scale-[0.97]';

/*
 * The room. A picture first, always; the live one is swapped in over it on
 * wide screens, and only when asked for on phones. Every hobby is written out
 * in the list under this, so nothing here has to be seen to be understood.
 */
export default function HobbyRoom() {
  const able = useCanRender3d('all');
  const wide = useCanRender3d();
  const box = useRef<HTMLDivElement>(null);
  const [asked, setAsked] = useState(false);
  const [close, setClose] = useState(false);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const [station, setStation] = useState<StationId | null>(null);
  const [said, setSaid] = useState('');
  const [sound, setSoundOn] = useState(false);
  const [values, setValues] = useState(DEFAULTS);
  const tags = useRef(new Map<StationId, HTMLElement>());
  const handle = useRef<RoomHandle>(null);

  const live = able && !lost && (asked || (wide && close));

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setClose(true);
        io.disconnect();
      },
      { rootMargin: '240px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!station) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStation(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [station]);

  useEffect(() => () => setSound(false), []);

  const onLost = useCallback(() => {
    setLost(true);
    setReady(false);
    setStation(null);
  }, []);
  const onReady = useCallback(() => setReady(true), []);

  const onChange = useCallback((id: string, value: number | string) => {
    setValues((v) => ({ ...v, [id]: value }));
    handle.current?.act(id, value);
  }, []);

  const open = live && ready;
  const here = stations.find((s) => s.id === station);

  return (
    <section aria-label="The room" className="mx-auto max-w-[84rem] scroll-mt-24 px-0 pt-10 sm:px-6 sm:pt-14 lg:max-w-[min(84rem,calc(112svh+3rem))]">
      <div
        ref={box}
        className={`relative aspect-square overflow-hidden bg-abyss sm:aspect-[8/5] sm:rounded-3xl ${
          station ? 'touch-none' : 'touch-pan-y'
        } ${open ? (station ? 'cursor-crosshair' : 'cursor-pointer') : ''}`}
      >
        <Image
          src={stills.room}
          alt="A small diorama: a warm room with a guitar corner, pool table, soldering desk, bookshelf and an old television, next to an outdoor court with a table tennis table and a basketball hoop."
          fill
          sizes="(min-width: 1344px) 1296px, 100vw"
          className={`object-contain transition-opacity duration-500 ease-out-strong ${open ? 'opacity-0' : ''}`}
        />
        {live && (
          <div
            aria-hidden="true"
            className={`absolute inset-0 select-none transition-opacity duration-500 ease-out-strong ${open ? '' : 'opacity-0'}`}
          >
            <RoomCanvas
              station={station}
              onPick={setStation}
              onSay={setSaid}
              tags={tags}
              handle={handle}
              onReady={onReady}
              onLost={onLost}
            />
          </div>
        )}

        {open && (
          <div
            className={`pointer-events-none absolute inset-0 hidden transition-opacity duration-200 ease-out-strong sm:block ${
              station ? 'opacity-0' : ''
            }`}
            aria-hidden="true"
          >
            {stations.map((s) => (
              <span
                key={s.id}
                ref={(el) => {
                  if (el) tags.current.set(s.id, el);
                  else tags.current.delete(s.id);
                }}
                className="absolute left-0 top-0"
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setStation(s.id)}
                  className={`${PILL} whitespace-nowrap bg-abyss/70 px-3 py-1.5 text-xs font-medium text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] hover:bg-white hover:text-abyss ${
                    station ? '' : 'pointer-events-auto'
                  }`}
                >
                  {nameOf(s.id)}
                </button>
              </span>
            ))}
          </div>
        )}

        {able && !live && !lost && !wide && (
          <button
            type="button"
            onClick={() => setAsked(true)}
            className={`${PILL} absolute bottom-5 left-1/2 -translate-x-1/2 bg-white font-medium text-abyss`}
          >
            Step into the room
          </button>
        )}
        {live && !ready && (
          <p role="status" className="absolute bottom-5 left-1/2 -translate-x-1/2 font-mono text-xs text-ink-dim">
            Opening the room
          </p>
        )}
        {open && station && (
          <button
            type="button"
            onClick={() => setStation(null)}
            className={`${PILL} absolute left-4 top-4 inline-flex items-center gap-2 bg-abyss/70 text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]`}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            Whole room
          </button>
        )}
        {open && station && said && (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[4.25rem] w-max max-w-[calc(100%-2rem)] sm:top-4 sm:max-w-[calc(100%-22rem)] -translate-x-1/2 rounded-2xl bg-abyss/75 px-4 py-2 text-center text-sm font-medium tabular-nums text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]"
          >
            {said}
          </p>
        )}
        {open && (
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => {
              setSound(!sound);
              setSoundOn(!sound);
            }}
            className={`${PILL} absolute right-4 top-4 inline-flex items-center gap-2 bg-abyss/70 text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]`}
          >
            {sound ? <Volume2 className="h-4 w-4" strokeWidth={1.5} /> : <VolumeX className="h-4 w-4" strokeWidth={1.5} />}
            {sound ? 'Sound on' : 'Sound off'}
          </button>
        )}
      </div>

      {live && (
        <div className="px-4 sm:px-2">
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pt-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            {stations.map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={!open}
                aria-pressed={station === s.id}
                onClick={(e) => {
                  setStation(station === s.id ? null : s.id);
                  // On a phone the row scrolls; bring the chosen one fully in.
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                }}
                className={`${PILL} shrink-0 ${
                  station === s.id ? 'bg-white text-abyss' : 'bg-white/[0.05] text-ink-dim hover:text-ink'
                }`}
              >
                {nameOf(s.id)}
              </button>
            ))}
          </div>
          <div className="flex min-h-[12rem] flex-col justify-start gap-4 pt-4 sm:min-h-[10rem]">
            <p className="text-sm text-ink-dim">
              {!here && 'Pick a corner. Each one can be played with.'}
              {here && (
                <>
                  <span className="[@media(hover:hover)]:hidden">{here.touchHint ?? here.hint}</span>
                  <span className="hidden [@media(hover:hover)]:inline">{here.hint}</span>
                </>
              )}
              <span role="status" className="sr-only">
                {said}
              </span>
            </p>
            {here?.controls && <Controls controls={here.controls} values={values} onChange={onChange} />}
            {here && (
              <div className="flex flex-wrap gap-2">
                {here.actions.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handle.current?.act(a.id)}
                    className={`${PILL} py-1.5 text-ink shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] hover:bg-white/[0.06]`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
