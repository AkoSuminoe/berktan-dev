'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { NAV_ITEMS, type WorkMenuItem } from '@/lib/navigation';
import StudyGlyph from './StudyGlyph';

/* Long enough that crossing Work on the way to About opens nothing. */
const OPEN_DELAY = 90;
/* Covers the few pixels between the label and the panel. */
const CLOSE_DELAY = 160;

const ITEM = 'px-3.5 py-2 text-sm font-medium tracking-tight';

/*
 * The labelled bar, md and up.
 *
 * The active pill is a second, already-highlighted copy of the whole row,
 * clipped down to the current item. Sliding the clip rather than a background
 * element means each letter changes colour exactly where the pill's edge is,
 * and it runs on clip-path alone: no layout animation, so it stays smooth
 * while the next page is rendering. It lives in the root layout, which is why
 * it survives navigation and can glide between pages at all.
 */
export default function DesktopNav({
  activeIndex,
  origin,
  works,
}: {
  activeIndex: number;
  origin: string;
  works: WorkMenuItem[];
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const pillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const pill = pillRef.current;
    if (!rail || !pill) return;

    const place = () => {
      const item = itemRefs.current[activeIndex];
      pill.style.opacity = item ? '1' : '0';
      if (!item || rail.offsetWidth === 0) return;
      const left = item.offsetLeft;
      const right = rail.clientWidth - left - item.offsetWidth;
      pill.style.clipPath = `inset(6px ${right}px 6px ${left}px round 999px)`;
      /* The first placement is a fact, not a movement. Reading layout commits
         it before transitions are switched on. */
      if (!pill.dataset.ready) {
        void pill.offsetWidth;
        pill.dataset.ready = 'true';
      }
    };

    place();
    // Catches the web font swapping in and the bar appearing at md.
    const observer = new ResizeObserver(place);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [activeIndex]);

  return (
    <nav
      aria-label="Main"
      className="fixed left-1/2 top-5 z-50 hidden -translate-x-1/2 md:block"
    >
      <div ref={railRef} className="material relative rounded-full p-1.5">
        <ul className="flex">
          {NAV_ITEMS.map((item, index) => {
            const active = index === activeIndex;
            const link = (
              <Link
                href={`${origin}${item.href}`}
                aria-current={active ? 'page' : undefined}
                className={`block whitespace-nowrap rounded-full transition-[color,transform] duration-200 ease-out-strong hover:text-ink active:scale-[0.97] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 ${ITEM} ${
                  active ? 'text-ink' : 'text-ink-dim'
                } ${item.href === '/work' ? 'pr-1' : ''}`}
              >
                {item.label}
              </Link>
            );
            const register = (el: HTMLLIElement | null) => {
              itemRefs.current[index] = el;
            };

            return item.href === '/work' ? (
              <WorkItem
                key={item.href}
                register={register}
                origin={origin}
                works={works}
                activeIndex={activeIndex}
              >
                {link}
              </WorkItem>
            ) : (
              <li key={item.href} ref={register}>
                {link}
              </li>
            );
          })}
        </ul>

        <div
          ref={pillRef}
          aria-hidden
          className="nav-pill pointer-events-none absolute inset-0 flex bg-white/[0.1] p-1.5 text-ink"
        >
          {NAV_ITEMS.map((item) => (
            <span
              key={item.href}
              className={`flex items-center whitespace-nowrap ${ITEM} ${
                item.href === '/work' ? 'pr-1' : ''
              }`}
            >
              {item.label}
              {item.href === '/work' && (
                /* Room for the real chevron, which shows through from below.
                   A copy could not turn with it. */
                <span className="ml-1 w-7" />
              )}
            </span>
          ))}
        </div>
      </div>
    </nav>
  );
}

/*
 * Work is a real link and, beside it, a disclosure button: a mouse gets the
 * panel by hovering, everyone else by pressing the chevron, and nobody loses
 * the page itself.
 *
 * The panel uses `.sheet`, not `.material`, because it sits inside one (see
 * globals.css). It stays mounted so it can be a CSS transition: those retarget
 * from wherever they are, so a cursor flicking in and out never restarts it.
 */
function WorkItem({
  register,
  origin,
  works,
  activeIndex,
  children,
}: {
  register: (el: HTMLLIElement | null) => void;
  origin: string;
  works: WorkMenuItem[];
  activeIndex: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [originX, setOriginX] = useState(0);
  const itemRef = useRef<HTMLLIElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pointer = useRef('');

  const show = () => {
    clearTimeout(timer.current);
    const item = itemRef.current;
    // The panel grows out of the word "Work", wherever that is in the bar.
    if (item) setOriginX(item.offsetLeft + item.offsetWidth / 2);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  // Arriving somewhere else closes it.
  useEffect(() => setOpen(false), [activeIndex]);

  return (
    <li
      ref={(el) => {
        itemRef.current = el;
        register(el);
      }}
      className="flex items-center"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return;
        clearTimeout(timer.current);
        timer.current = setTimeout(show, OPEN_DELAY);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse') return;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        hide();
        buttonRef.current?.focus();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) hide();
      }}
    >
      {children}
      <button
        ref={buttonRef}
        type="button"
        aria-label="Show projects"
        aria-expanded={open}
        aria-controls="work-menu"
        onPointerDown={(event) => {
          pointer.current = event.pointerType;
        }}
        onClick={(event) => {
          /* A mouse has already opened it by arriving, so its click must not
             be the thing that shuts it. */
          const byMouse = event.detail > 0 && pointer.current === 'mouse';
          if (open && !byMouse) hide();
          else show();
        }}
        className="ml-1 flex h-8 w-7 items-center justify-center rounded-full text-ink-dim transition-colors duration-200 ease-out-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
      >
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-200 ease-out-strong motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={1.5}
        />
      </button>

      <div
        id="work-menu"
        data-open={open}
        className="nav-panel absolute inset-x-0 top-full pt-3"
        style={{ transformOrigin: `${originX}px 0` }}
      >
        <div className="sheet rounded-[1.75rem] p-2.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.05),0_30px_70px_-24px_rgba(0,0,0,0.9)]">
          <ul className="grid grid-cols-2 gap-1">
            {works.map((work) => (
              <li key={work.slug}>
                <Link
                  href={`${origin}/work/${work.slug}`}
                  prefetch={false}
                  onClick={hide}
                  className="flex h-full items-center gap-4 rounded-2xl p-2.5 transition-colors duration-200 ease-out-strong hover:bg-white/[0.05] focus-visible:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
                >
                  <StudyGlyph slug={work.slug} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug tracking-tight text-ink">
                      {work.name}
                    </span>
                    <span className="mt-1 block text-xs text-ink-dim">
                      {work.note}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href={`${origin}/work`}
            prefetch={false}
            onClick={hide}
            className="group mt-1 flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium text-ink-dim transition-colors duration-200 ease-out-strong hover:bg-white/[0.05] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
          >
            All work and GitHub
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 ease-out-strong group-hover:translate-x-0.5"
              strokeWidth={1.5}
            />
          </Link>
        </div>
      </div>
    </li>
  );
}
