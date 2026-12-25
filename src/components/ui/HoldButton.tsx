'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/*
 * Press and keep pressing. The fill is slow while the person is deciding and
 * quick to leave if they let go. Space and Enter hold it too; a click that
 * arrives with no press before it is assistive technology, which cannot hold
 * anything, so that one counts straight away.
 */
export default function HoldButton({
  onConfirm,
  children,
  duration = 900,
  disabled,
  className = '',
}: {
  onConfirm: () => void;
  children: ReactNode;
  duration?: number;
  disabled?: boolean;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pressed = useRef(false);

  const start = () => {
    if (pressed.current || disabled) return;
    pressed.current = true;
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, duration);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      disabled={disabled}
      data-holding={holding}
      onPointerDown={(e) => e.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={() => {
        stop();
        pressed.current = false;
      }}
      onBlur={stop}
      onClick={() => {
        if (!pressed.current) onConfirm();
        pressed.current = false;
      }}
      className={`hold relative select-none overflow-hidden rounded-full bg-ink px-6 py-3 text-sm font-medium text-abyss [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 focus-visible:ring-offset-4 focus-visible:ring-offset-abyss disabled:opacity-50 ${className}`}
    >
      <span
        aria-hidden
        className="hold-fill absolute inset-0 bg-glow"
        style={holding ? { transitionDuration: `${duration}ms` } : undefined}
      />
      <span className="relative">{children}</span>
    </button>
  );
}
