'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/*
 * The site was one page until 2026-12-25, and links like berktan.dev/#contact
 * are out in the world. A fragment never reaches the server, so neither
 * middleware nor a redirect in next.config can catch them; only this can.
 *
 * Rendered on the home page alone, because that is where those links land.
 */
const MOVED: Record<string, string> = {
  '#about': '/about',
  '#experience': '/about#experience',
  '#skills': '/about#skills',
  '#faq': '/about#faq',
  '#projects': '/work',
  '#contact': '/contact',
};

export default function HashRedirect() {
  const router = useRouter();

  useEffect(() => {
    const follow = () => {
      const target = MOVED[window.location.hash];
      // replace, so Back does not land on the old link and bounce forward.
      if (target) router.replace(target);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [router]);

  return null;
}
