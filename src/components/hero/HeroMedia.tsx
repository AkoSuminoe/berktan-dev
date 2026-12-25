'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { motion, useTransform, type MotionValue } from 'framer-motion';
import { useCanRender3d } from '@/components/three/gate';

const LaptopCanvas = dynamic(() => import('./LaptopCanvas'), { ssr: false });

/*
 * Four layers in one box, each a stand-in for the next: the still, the
 * exploded still, the film, the live scene. They share a camera, so swapping
 * one for another is a crossfade between two pictures of the same thing.
 */
export default function HeroMedia({
  explode,
}: {
  explode: MotionValue<number>;
}) {
  const can = useCanRender3d();
  const [idle, setIdle] = useState(false);
  const [live, setLive] = useState(false);
  const [lost, setLost] = useState(false);
  const closed = useTransform(explode, [0.1, 0.5], [1, 0]);
  const open = useTransform(explode, [0.3, 0.7], [0, 1]);

  useEffect(() => {
    // three.js is a quarter of a megabyte; it waits for the film and for the
    // main thread.
    let handle = 0;
    const queue = () => {
      handle = window.setTimeout(() => setIdle(true), 350);
    };
    const state = document.documentElement.dataset.intro;
    if (state === 'wait' || state === 'play') {
      window.addEventListener('intro:end', queue, { once: true });
    } else queue();
    return () => {
      clearTimeout(handle);
      window.removeEventListener('intro:end', queue);
      // Leaving the page: a client-side return home plays no film, so its
      // timings must not linger.
      if (window.location.pathname !== '/') {
        delete document.documentElement.dataset.intro;
      }
    };
  }, []);

  const show = can && idle && !lost;

  return (
    <>
      <div aria-hidden className="hero-media">
        <div className="hero-frame" suppressHydrationWarning>
          <div className="hero-stills" data-hidden={show && live}>
            <motion.div style={{ opacity: closed }} className="absolute inset-0">
              <picture>
                <source media="(min-width: 1024px)" srcSet="/3d/laptop-hero.webp" />
                <img src="/3d/laptop-tall.webp" alt="" fetchPriority="high" />
              </picture>
            </motion.div>
            <motion.div
              style={{ opacity: open }}
              className="hero-open absolute inset-0"
            >
              <picture>
                <source media="(min-width: 1024px)" srcSet="/3d/laptop-open.webp" />
                <img
                  src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
                  alt=""
                />
              </picture>
            </motion.div>
          </div>
          {show && (
            <div className="hero-live" data-live={live}>
              <LaptopCanvas
                explode={explode}
                onReady={() => setLive(true)}
                onLost={() => {
                  setLive(false);
                  setLost(true);
                }}
              />
            </div>
          )}
          <video
            className="hero-video"
            muted
            playsInline
            preload="none"
            suppressHydrationWarning
          />
        </div>
      </div>
      <span aria-hidden className="hero-skip">
        Press anywhere to skip
      </span>
    </>
  );
}
