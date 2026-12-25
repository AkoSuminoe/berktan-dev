'use client';

import { useEffect, useRef } from 'react';

/*
 * A small choice between a few words. Same construction as the pill in the
 * menu: a second, already-lit copy of the row, clipped to the current item,
 * so letters change colour exactly where the edge passes over them.
 */
export default function PillTabs<T extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  const row = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const index = options.findIndex((o) => o.value === value);

  useEffect(() => {
    const el = row.current;
    const lit = pill.current;
    if (!el || !lit) return;
    const place = () => {
      const item = el.children[index] as HTMLElement | undefined;
      if (!item || el.offsetWidth === 0) return;
      const right = el.offsetWidth - item.offsetLeft - item.offsetWidth;
      lit.style.clipPath = `inset(4px ${right}px 4px ${item.offsetLeft}px round 999px)`;
      lit.style.opacity = '1';
      if (!lit.dataset.ready) {
        void lit.offsetWidth;
        lit.dataset.ready = 'true';
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [index]);

  const item = 'whitespace-nowrap rounded-full px-4 py-1.5 text-sm';

  return (
    <div
      role="group"
      aria-label={label}
      className={`relative inline-flex rounded-full bg-white/[0.03] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),inset_0_0_0_1px_rgba(255,255,255,0.05)] ${className}`}
    >
      <div ref={row} className="relative flex p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={`${item} text-ink-dim transition-[color,transform] duration-200 ease-out-strong hover:text-ink active:scale-[0.97] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/50`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div
        ref={pill}
        aria-hidden
        className="nav-pill pointer-events-none absolute inset-0 flex bg-[#26262c] p-1 text-ink opacity-0"
      >
        {options.map((o) => (
          <span key={o.value} className={item}>
            {o.label}
          </span>
        ))}
      </div>
    </div>
  );
}
