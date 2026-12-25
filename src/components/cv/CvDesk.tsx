'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, X } from 'lucide-react';
import marks from '@/lib/cv-sheet.json';
import paper from '@/lib/cv-paper.webp';
import SceneFrame from '@/components/three/SceneFrame';
import type { Desk } from './desk';
import { previews } from './previews';

const PaperCanvas = dynamic(() => import('./PaperCanvas'), { ssr: false });

const WIDE = '(min-width: 1280px)';
/** PPO is a skill called `rl` in cv.ts. */
const markOf = (id: string) => (marks as unknown as Record<string, [number, number]>)[id === 'ppo' ? 'rl' : id] ?? null;

/*
 * The sheet of paper beside the CV, and the previews that open in front of it.
 *
 * The CV itself stays server-rendered HTML. Anything in it with a
 * `data-preview` opens that preview on a mouse hover; the Preview buttons
 * (`data-preview-pin`) do the same for a keyboard or a finger and keep it open.
 * On a wide screen the tab comes out beside the entry; anywhere narrower it
 * opens inside the entry, in its `data-preview-slot`.
 */
export default function CvDesk() {
  const [id, setId] = useState<string | null>(null);
  const [pinned, setPinned] = useState(false);
  const [wide, setWide] = useState(true);
  const desk = useRef<Desk>({ mark: null, open: false });
  const column = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const now = useRef({ id, pinned });
  now.current = { id, pinned };

  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const check = () => setWide(query.matches);
    check();
    query.addEventListener('change', check);
    return () => query.removeEventListener('change', check);
  }, []);

  useEffect(() => {
    const sheet = document.querySelector<HTMLElement>('.cv-sheet');
    if (!sheet) return;
    let timer = 0;
    const later = (ms: number, run: () => void) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(run, ms);
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || now.current.pinned || !window.matchMedia(WIDE).matches) return;
      const at = e.target as Element;
      // Resting on the tab keeps it.
      if (tab.current?.contains(at)) return window.clearTimeout(timer);
      const source = at.closest<HTMLElement>('[data-preview]');
      const next = source?.dataset.preview;
      if (!source || !next || !previews[next]) return later(220, () => setId(null));
      // A moment's rest first, so crossing the page does not flick through all.
      later(now.current.id ? 90 : 130, () => {
        from.current = source;
        setId(next);
      });
    };
    const leave = () => {
      if (!now.current.pinned) later(220, () => setId(null));
    };
    const click = (e: MouseEvent) => {
      const button = (e.target as Element).closest<HTMLElement>('[data-preview-pin]');
      const next = button?.dataset.previewPin;
      if (!button || !next) return;
      window.clearTimeout(timer);
      const off = now.current.pinned && now.current.id === next;
      from.current = button;
      setPinned(!off);
      setId(off ? null : next);
    };
    sheet.addEventListener('pointerover', over);
    sheet.addEventListener('pointerleave', leave);
    sheet.addEventListener('click', click);
    return () => {
      window.clearTimeout(timer);
      sheet.removeEventListener('pointerover', over);
      sheet.removeEventListener('pointerleave', leave);
      sheet.removeEventListener('click', click);
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (tab.current?.contains(document.activeElement)) from.current?.focus();
      setPinned(false);
      setId(null);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [id]);

  // The buttons live in server-rendered HTML, so their state is written on.
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('[data-preview-pin]').forEach((b) => {
      b.setAttribute('aria-expanded', String(pinned && b.dataset.previewPin === id));
    });
    desk.current.mark = id ? markOf(id) : null;
    desk.current.open = Boolean(id);
  }, [id, pinned]);

  // Level with whatever opened it, as far as the column allows.
  useEffect(() => {
    const el = tab.current;
    const box = column.current;
    if (!el || !box || !wide || !id || !from.current) return;
    const top = from.current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const y = Math.round(Math.max(0, Math.min(box.clientHeight - el.offsetHeight, top - 12)));
    el.style.setProperty('--y', `${y}px`);
  }, [id, wide]);

  // The last one stays inside while the tab goes away.
  const last = useRef<string | null>(null);
  if (id) last.current = id;
  const view = id ?? last.current;
  const show = view ? previews[view] : undefined;
  const card = show && (
    <div key={view} className="cv-tab-in">
      <div className="relative aspect-[16/9] overflow-hidden rounded-[14px] bg-[#08080c]">{show.art}</div>
      <div className="px-3 pb-3 pt-3.5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[15px] font-medium tracking-[-0.01em] text-ink">{show.name}</p>
          {pinned && (
            <button
              type="button"
              aria-label="Close the preview"
              onClick={() => {
                from.current?.focus();
                setPinned(false);
                setId(null);
              }}
              className="-m-2 rounded-full p-2 text-ink-dim transition-colors duration-200 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
            >
              <X aria-hidden className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
        <p className="mt-1.5 text-[13.5px] leading-[1.55] text-ink-dim">{show.line}</p>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
          {show.link && (
            <a
              href={show.link.href}
              className="inline-flex items-center gap-1 rounded-sm py-1 font-medium text-glow transition-colors duration-200 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
            >
              {show.link.label}
              <ArrowUpRight aria-hidden className="h-3 w-3" strokeWidth={1.5} />
            </a>
          )}
          {show.note && <span className="text-ink-dim">{show.note}</span>}
        </div>
      </div>
    </div>
  );

  // PPO and Kepler are words inside wattscale, so they open there.
  const slot =
    !wide && pinned && id
      ? document.querySelector(`[data-preview-slot~="${id}"]`)
      : null;

  return (
    <aside aria-label="Preview" className="cv-desk relative hidden min-w-0 xl:col-start-2 xl:row-span-3 xl:row-start-1 xl:block">
      <div ref={column} className="cv-desk-column sticky top-20 h-[calc(100vh-6rem)] max-h-[52rem]">
        <div className="absolute inset-x-0 top-0 h-[min(100%,38rem)]">
          <SceneFrame still={paper} alt="" sizes="(min-width: 1280px) 424px, 1px" className="h-full" media={WIDE}>
            {(props) => <PaperCanvas {...props} desk={desk} />}
          </SceneFrame>
        </div>
        <div ref={tab} data-open={Boolean(wide && id) || undefined} className="cv-tab bezel !rounded-[20px] !p-1.5">
          <div className="bezel-core !rounded-[15px] p-1">{wide && card}</div>
        </div>
      </div>
      {slot && createPortal(<div className="bezel mt-4 max-w-sm !rounded-[20px] !p-1.5"><div className="bezel-core !rounded-[15px] p-1">{card}</div></div>, slot)}
    </aside>
  );
}
