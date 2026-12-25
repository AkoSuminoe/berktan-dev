'use client';

import Image, { type StaticImageData } from 'next/image';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useCanRender3d } from './gate';

export type SceneProps = { onReady: () => void; onLost: () => void };

/*
 * A picture that turns into a scene. The still is what everyone gets first and
 * what phones, reduced motion and machines without WebGL keep; the scene is
 * fetched when it is nearly on screen and fades in over it once drawn.
 */
export default function SceneFrame({
  still,
  tall,
  alt,
  sizes,
  className = '',
  children,
  onLive,
  media,
  fit = 'contain',
  after = 0,
}: {
  still: StaticImageData;
  /** Another picture for narrow screens, where the frame is upright. */
  tall?: StaticImageData;
  alt: string;
  sizes: string;
  className?: string;
  children: (props: SceneProps) => ReactNode;
  onLive?: (live: boolean) => void;
  /** Which screens may go live. Desktop only unless said otherwise. */
  media?: string;
  fit?: 'contain' | 'cover';
  /** Milliseconds to hold back once it is near, so the words go first. */
  after?: number;
}) {
  const able = useCanRender3d(media);
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        timer = window.setTimeout(() => setNear(true), after);
        io.disconnect();
      },
      { rootMargin: '300px' }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [after]);

  const onReady = useCallback(() => setReady(true), []);
  const onLost = useCallback(() => {
    setLost(true);
    setReady(false);
  }, []);

  const live = able && near && !lost;
  const shown = live && ready;
  useEffect(() => onLive?.(shown), [onLive, shown]);

  const fade = 'transition-opacity duration-500 ease-out-strong';
  return (
    <div ref={box} className={`relative ${className}`}>
      {[still, ...(tall ? [tall] : [])].map((src) => (
        <Image
          key={src.src}
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          className={`${fit === 'cover' ? 'object-cover' : 'object-contain'} ${fade} ${shown ? 'opacity-0' : ''} ${
            !tall ? '' : src === tall ? 'sm:hidden' : 'hidden sm:block'
          }`}
        />
      ))}
      {live && (
        <div aria-hidden="true" className={`absolute inset-0 ${fade} ${shown ? '' : 'opacity-0'}`}>
          {children({ onReady, onLost })}
        </div>
      )}
    </div>
  );
}
