'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

/* How far it leans, in pixels. Past about 8 the label starts to feel loose. */
const REACH = 7;
const SPRING = { stiffness: 260, damping: 20, mass: 0.6 };

/*
 * Leans its child toward the cursor. The box that listens never moves, only
 * what is inside it, so the target cannot run away from the pointer.
 */
export default function Magnetic({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const x = useSpring(useMotionValue(0), SPRING);
  const y = useSpring(useMotionValue(0), SPRING);

  const lean = (event: PointerEvent) => {
    if (reduce || event.pointerType !== 'mouse' || !box.current) return;
    const r = box.current.getBoundingClientRect();
    x.set(((event.clientX - r.left) / r.width - 0.5) * 2 * REACH);
    y.set(((event.clientY - r.top) / r.height - 0.5) * 2 * REACH * 0.7);
  };
  const rest = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <span
      ref={box}
      onPointerMove={lean}
      onPointerLeave={rest}
      className={`-m-2.5 inline-block p-2.5 ${className}`}
    >
      <motion.span className="inline-block" style={{ x, y }}>
        {children}
      </motion.span>
    </span>
  );
}
