'use client';

import { usePathname } from 'next/navigation';

/*
 * Renders its children everywhere except the listed routes, and UNMOUNTS them
 * there rather than hiding them, so their effects stop too (NowPlaying polls
 * Spotify every 10s; hidden, it would keep doing so on a page that shows
 * nothing of it).
 *
 * Used for ambient chrome that does not belong on a document: /cv is read by
 * recruiters, often on a phone after scanning a QR code, and a now-playing
 * pill or a second floating button over the first lines of a CV is noise.
 */
export default function RouteGate({
  hideOn,
  children,
}: {
  hideOn: readonly string[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (hideOn.includes(pathname)) return null;
  return <>{children}</>;
}
