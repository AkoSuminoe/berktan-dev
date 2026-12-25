import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Goo from './Goo';

/*
 * The site's one button shape. `light` is for the single thing a page most
 * wants pressed, `quiet` for everything beside it. Without an href it draws
 * the button only, for use inside a card that is already a link.
 */
export default function Pill({
  href,
  tone = 'quiet',
  external = false,
  arrow = 'out',
  className = '',
  children,
}: {
  href?: string;
  tone?: 'light' | 'quiet';
  /** Another hostname: a plain anchor, in a new tab. */
  external?: boolean;
  arrow?: 'out' | 'on';
  className?: string;
  children: ReactNode;
}) {
  const Arrow = arrow === 'out' ? ArrowUpRight : ArrowRight;
  const look = `pill pill-${tone} ${className}`;
  const inside = (
    <>
      <Goo />
      <span className="relative">{children}</span>
      <span className="pill-arrow">
        <Arrow className="h-4 w-4" strokeWidth={1.5} />
      </span>
    </>
  );
  if (!href) {
    return (
      <span data-goo className={look}>
        {inside}
      </span>
    );
  }
  if (external) {
    return (
      <a data-goo href={href} target="_blank" rel="noopener noreferrer" className={look}>
        {inside}
      </a>
    );
  }
  return (
    <Link data-goo href={href} className={look}>
      {inside}
    </Link>
  );
}
