'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
} from 'framer-motion';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import HeroMedia from '@/components/hero/HeroMedia';
import Magnetic from '@/components/ui/Magnetic';
import { siteConfig } from '@/lib/site-config';
import Pill from '@/components/ui/Pill';

const LAYERS = [
  ['Screen', 'The server never needs it. It is on for you.'],
  ['Keyboard', 'Seven keys stay lit. You know which ones.'],
  ['Cooling', 'Two fans on one set of copper pipes.'],
  ['Board', 'The CPU serves these pages. The GPU writes subtitles.'],
  ['Base', 'A battery, so a pulled plug is not an outage.'],
] as const;

const line = (i: number) => ({ '--i': i }) as CSSProperties;

export default function Hero() {
  const reduce = useReducedMotion();

  /*
   * Everything is measured in screens scrolled, because the section is a
   * different height for different people: two and a half screens where the
   * laptop comes apart, one screen everywhere else (see .hero-track).
   */
  const { scrollY } = useScroll();
  const screens = useTransform(scrollY, (y) =>
    typeof window === 'undefined' ? 0 : y / (window.innerHeight || 1)
  );
  // Where the laptop shares the screen, the copy leaves early to make room. On
  // a phone people are still reading it, so it waits until it is nearly gone.
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setPinned(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  const opacity = useTransform(screens, pinned ? [0.06, 0.5] : [0.5, 0.95], [1, 0]);
  const y = useTransform(screens, [0, 0.6], [0, -60]);
  // Out of the tab order once it cannot be seen.
  const visibility = useTransform(opacity, (o) => (o < 0.02 ? 'hidden' : 'visible'));
  const explode = useTransform(screens, [0.25, 1.05], [0, 1]);
  const notes = useTransform(screens, [0.75, 1], [0, 1]);
  const notesY = useTransform(screens, [0.75, 1], [24, 0]);

  return (
    <section id="hero" className="hero-track relative">
      <div className="hero-stage">
        <HeroMedia explode={explode} />

        <motion.div
          style={reduce ? undefined : { opacity, y, visibility }}
          className="cinematic relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6"
        >
          {/* Narrower on desktop: the right half belongs to the laptop. */}
          <div className="max-w-3xl">
            <div className="hero-line" style={line(0)}>
              <span className="inline-flex items-center gap-2.5 rounded-full bg-white/[0.045] px-3.5 py-1.5 text-xs text-ink-dim shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.05)]">
                <span className="status-dot h-1.5 w-1.5 rounded-full bg-glow" />
                Open to 2027 graduate roles in London
              </span>
            </div>

            {/* The name is the h1 and the slogan is a paragraph: the page's one
                top-level heading should name who it is about, which is what a
                crawler and a screen reader take the page to be. The visual
                hierarchy is untouched; only the elements swapped. */}
            <h1
              style={line(1)}
              className="hero-line mt-8 text-base sm:text-lg font-medium text-ink-dim"
            >
              Berktan Solmaz
            </h1>

            <p
              style={line(2)}
              className="hero-line mt-4 text-5xl sm:text-6xl lg:text-5xl xl:text-[4.25rem] 2xl:text-7xl font-semibold tracking-tighter leading-[1.02] text-ink"
            >
              Refined software,
              <br />
              built with intent.
            </p>

            <p
              style={line(3)}
              className="hero-line mt-8 max-w-xl lg:max-w-sm xl:max-w-lg text-base sm:text-lg leading-relaxed text-ink-dim"
            >
              Final year BEng Software Engineering at the University of
              Westminster, London, graduating in 2027. I build polished products
              across web, servers and hardware.
            </p>

            <div
              style={line(4)}
              className="hero-line mt-10 flex flex-wrap items-center gap-4"
            >
              {/* Primary points at /work: the case study pages are the richest
                  surface on the site. */}
              <Magnetic>
                <Pill href="/work" tone="light">
                  View work
                </Pill>
              </Magnetic>
              {/*
                Secondary pill: the CV, because for the audience this site is
                for (graduate recruiters) it is the next question after the
                work. Points at the /cv route, not the file, so it stays a
                same-tab navigation and never starts a download. Contact is
                still one press away here and from the menu.
              */}
              {siteConfig.cvUrl && (
                <Pill href={siteConfig.cvUrl}>Read the CV</Pill>
              )}
              <Link
                href="/contact"
                className="group inline-flex items-center gap-2 text-sm font-medium text-ink-dim transition-colors duration-[280ms] ease-out-strong hover:text-ink"
              >
                Get in touch
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-[280ms] ease-out-strong group-hover:-translate-y-px group-hover:translate-x-px"
                  strokeWidth={1.5}
                />
              </Link>
            </div>
          </div>
        </motion.div>

        {/* What the scroll is for. Hidden where nothing comes apart; /lab says
            the same about the machine in plain text. */}
        <motion.div
          style={{ opacity: notes, y: notesY }}
          className="hero-notes pointer-events-none absolute inset-0 z-10 items-center"
        >
          <div className="mx-auto w-full max-w-6xl px-6">
            <div className="max-w-sm">
              <h2 className="text-3xl font-semibold leading-tight tracking-tight text-ink">
                This page came out of this laptop.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-ink-dim">
                An MSI GF65 Thin in my flat is the whole server.
              </p>
              <ol className="mt-8 space-y-4">
                {LAYERS.map(([name, note]) => (
                  <li key={name} className="flex gap-5 text-sm leading-relaxed">
                    <span className="w-20 shrink-0 font-medium text-ink">
                      {name}
                    </span>
                    <span className="text-ink-dim">{note}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
