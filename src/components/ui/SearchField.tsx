'use client';

import { useRef } from 'react';
import { Search, X } from 'lucide-react';

/*
 * A magnifier that opens into a field over whatever shares its row. The field
 * is always full width and only its clip moves, so nothing reflows and it
 * grows out of the icon that was pressed.
 */
export default function SearchField({
  open,
  onOpenChange,
  value,
  onChange,
  label,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const shut = () => {
    onChange('');
    onOpenChange(false);
    button.current?.focus();
  };

  return (
    <div
      role="search"
      data-open={open}
      className="search absolute inset-0 flex items-center bg-[#1b1b20] has-[input:focus-visible]:shadow-[inset_0_0_0_1px_rgba(130,143,255,0.5)] rounded-full"
      style={{ pointerEvents: open ? undefined : 'none' }}
    >
      <input
        ref={input}
        type="text"
        value={value}
        inert={!open}
        aria-label={label}
        placeholder="Name, language or topic"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && shut()}
        className={`h-full min-w-0 flex-1 rounded-full bg-transparent pl-4 text-base text-ink outline-none transition-opacity duration-200 ease-out-strong placeholder:text-ink-faint sm:text-sm ${
          open ? '' : 'opacity-0'
        }`}
      />
      <button
        ref={button}
        type="button"
        aria-label={open ? 'Close search' : label}
        aria-expanded={open}
        onClick={() => {
          if (open) return shut();
          onOpenChange(true);
          /* Same tick as the press, or a phone will not raise its keyboard. */
          input.current?.removeAttribute('inert');
          input.current?.focus();
        }}
        className="pointer-events-auto flex h-[2.375rem] w-[2.375rem] shrink-0 items-center justify-center rounded-full text-ink-dim transition-colors duration-200 ease-out-strong hover:text-ink focus-visible:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-glow/60"
      >
        {open ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Search className="h-4 w-4" strokeWidth={1.5} />}
      </button>
    </div>
  );
}
