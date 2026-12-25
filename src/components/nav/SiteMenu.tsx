'use client';

import { usePathname } from 'next/navigation';
import { useApexOrigin } from '@/hooks/useApexOrigin';
import { activeNavIndex, type WorkMenuItem } from '@/lib/navigation';
import DesktopNav from './DesktopNav';
import MobileNav from './MobileNav';

/*
 * The site's one navigation, in the root layout so it persists across pages.
 * On whisper.berktan.dev every href gets the apex origin, and the page there
 * counts as Lab whatever its path says: "/" on that host is the demo.
 */
export default function SiteMenu({ works }: { works: WorkMenuItem[] }) {
  const pathname = usePathname();
  const origin = useApexOrigin();
  const onDemo = origin !== '' || pathname.startsWith('/whisper');
  const activeIndex = activeNavIndex(onDemo ? '/lab' : pathname);

  return (
    <>
      <DesktopNav activeIndex={activeIndex} origin={origin} works={works} />
      <MobileNav activeIndex={activeIndex} origin={origin} />
    </>
  );
}
