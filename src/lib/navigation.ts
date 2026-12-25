/* The one list of top-level pages. Desktop bar and mobile sheet both read it. */
export type NavItem = { href: string; label: string };

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Home' },
  { href: '/work', label: 'Work' },
  { href: '/about', label: 'About' },
  { href: '/lab', label: 'Lab' },
  { href: '/off-the-clock', label: 'Off the clock' },
  { href: '/cv', label: 'CV' },
  { href: '/contact', label: 'Contact' },
];

/** Which item owns this path, or -1 on a page no item owns (404, privacy). */
export function activeNavIndex(pathname: string): number {
  return NAV_ITEMS.findIndex(({ href }) =>
    href === '/'
      ? pathname === '/'
      : pathname === href || pathname.startsWith(`${href}/`)
  );
}

/** The slice of a case study the Work menu shows. */
export type WorkMenuItem = { slug: string; name: string; note: string };
