'use client';

import { useRef } from 'react';
import type { Control } from './stations';

type Values = Record<string, number | string>;
type Props = { controls: Control[]; values: Values; onChange: (id: string, value: number | string) => void };

/** The knobs under the room: what a corner lets you set before you play. */
export default function Controls({ controls, values, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
      {controls.map((c) => {
        if (c.kind === 'spin') return <Tip key={c.id} values={values} onChange={onChange} />;
        if (c.kind === 'range')
          return (
            <label key={c.id} className="flex items-center gap-3 text-sm text-ink-dim">
              {c.label}
              <input
                type="range"
                min={c.min}
                max={c.max}
                value={Number(values[c.id])}
                onChange={(e) => onChange(c.id, Number(e.target.value))}
                className="slider w-32"
              />
              <span className="w-10 font-mono text-xs tabular-nums text-ink">
                {values[c.id]}
                {c.unit}
              </span>
            </label>
          );
        return (
          <fieldset key={c.id} className="flex items-center gap-3 text-sm text-ink-dim">
            <legend className="sr-only">{c.label}</legend>
            <span aria-hidden="true">{c.label}</span>
            <span className="flex rounded-full bg-white/[0.05] p-1">
              {c.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={values[c.id] === o.id}
                  onClick={() => onChange(c.id, o.id)}
                  className={`rounded-full px-3 py-1 text-xs transition-[background-color,color] duration-200 ease-out-strong ${
                    values[c.id] === o.id ? 'bg-white text-abyss' : 'text-ink-dim hover:text-ink'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </span>
          </fieldset>
        );
      })}
    </div>
  );
}

/** Where the cue meets the white. Drag the dot, or use the two sliders it hides. */
function Tip({ values, onChange }: Omit<Props, 'controls'>) {
  const held = useRef(false);
  const side = Number(values.side);
  const top = Number(values.top);
  const put = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    let x = ((e.clientX - box.left) / box.width) * 2 - 1;
    let y = 1 - ((e.clientY - box.top) / box.height) * 2;
    const d = Math.max(1, Math.hypot(x, y) / 0.8);
    x /= d * 0.8;
    y /= d * 0.8;
    // The middle is easy to come back to.
    if (Math.hypot(x, y) < 0.16) x = y = 0;
    onChange('side', Math.round(x * 100));
    onChange('top', Math.round(y * 100));
  };
  const word = [top > 10 ? 'top' : top < -10 ? 'back' : '', side > 10 ? 'right' : side < -10 ? 'left' : ''].filter(Boolean).join(' ');
  return (
    <div className="flex items-center gap-3 text-sm text-ink-dim">
      <span>Spin</span>
      <div
        className="relative h-14 w-14 cursor-pointer touch-none rounded-full bg-[radial-gradient(circle_at_36%_28%,#fff,#dcd9cf_55%,#8f8d88)] focus-within:ring-2 focus-within:ring-glow focus-within:ring-offset-2 focus-within:ring-offset-abyss"
        onPointerDown={(e) => {
          held.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          put(e);
        }}
        onPointerMove={(e) => held.current && put(e)}
        onPointerUp={() => (held.current = false)}
        onPointerCancel={() => (held.current = false)}
      >
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -ml-[5px] -mt-[5px] h-2.5 w-2.5 rounded-full bg-[#2b36c9]"
          style={{ transform: `translate(${side * 0.22}px, ${-top * 0.22}px)` }}
        />
        {(['side', 'top'] as const).map((id) => (
          <input
            key={id}
            type="range"
            min={-100}
            max={100}
            step={10}
            value={Number(values[id])}
            onChange={(e) => onChange(id, Number(e.target.value))}
            aria-label={id === 'side' ? 'Side spin, left to right' : 'Back spin to top spin'}
            className="sr-only"
          />
        ))}
      </div>
      <span className="w-16 text-xs text-ink">{word || 'none'}</span>
    </div>
  );
}
