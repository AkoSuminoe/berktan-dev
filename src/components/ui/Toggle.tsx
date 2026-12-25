'use client';

/* A switch whose knob squashes under the finger and stretches as it travels.
   All of it is CSS (see .toggle in globals.css), so it can be flipped back
   halfway and simply turns round. */
export default function Toggle({
  on,
  onChange,
  children,
  disabled,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flip inline-flex items-center gap-3 rounded-full py-1.5 text-sm text-ink-dim transition-colors duration-200 ease-out-strong hover:text-ink disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 focus-visible:ring-offset-4 focus-visible:ring-offset-abyss"
    >
      <span aria-hidden className="flip-track">
        <span className="flip-knob" />
      </span>
      {children}
    </button>
  );
}
