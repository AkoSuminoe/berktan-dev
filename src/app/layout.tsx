import type { Metadata, Viewport } from 'next';
import { Inter, Geist_Mono } from 'next/font/google';
import './globals.css';
import SiteMenu from '@/components/nav/SiteMenu';
import SpotlightCursor from '@/components/SpotlightCursor';
import Providers from '@/components/Providers';
import NowPlaying from '@/components/NowPlaying';
import Analytics from '@/components/Analytics';
import RouteGate from '@/components/RouteGate';
import { siteConfig } from '@/lib/site-config';
import { caseStudies } from '@/lib/case-studies';
import { buildMetadata, DEFAULT_TITLE, SITE_URL } from '@/lib/seo';

/* Routes that are documents: no Spotify pill. The menu stays, because it is
   the only navigation. */
const DOCUMENT_ROUTES = ['/cv'] as const;

/* Cut down here, on the server, so the case study text itself never ships in
   the client bundle of every page. */
const WORK_MENU = caseStudies.map((study) => ({
  slug: study.slug,
  name: study.name,
  note: study.stack.slice(0, 3).join(', '),
}));

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...buildMetadata({ path: '/' }),
  /*
   * Overrides buildMetadata's absolute title on purpose. The template only
   * applies to child segments, never to the layout's own title, so the root
   * has to declare both halves: `default` for `/`, `template` for everything
   * that renders inside it.
   */
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${siteConfig.fullName}`,
  },
  applicationName: siteConfig.fullName,
  authors: [{ name: siteConfig.fullName, url: SITE_URL }],
  creator: siteConfig.fullName,
  publisher: siteConfig.fullName,
  category: 'technology',
  // Stops iOS Safari turning years and numbers in the copy into phone links.
  formatDetection: { email: false, address: false, telephone: false },
};

export const viewport: Viewport = {
  // Matches `abyss`, so the browser chrome does not flash white on load.
  themeColor: '#050506',
  colorScheme: 'dark',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${geistMono.variable} font-sans grain`}
        suppressHydrationWarning
      >
        {/* Layered ambient field: three drifting orb layers, a lamp at the
            horizon, then a vignette that grounds the corners */}
        <div aria-hidden className="ambient ambient-a" />
        <div aria-hidden className="ambient ambient-b" />
        <div aria-hidden className="ambient ambient-c" />
        <div aria-hidden className="ambient-horizon" />
        <div aria-hidden className="ambient-vignette" />
        {/* Engineering column guides marking the content container edges */}
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 hidden xl:block">
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-[36rem] bg-gradient-to-b from-transparent via-white/[0.05] to-transparent" />
          <div className="absolute inset-y-0 left-1/2 w-px translate-x-[36rem] bg-gradient-to-b from-transparent via-white/[0.05] to-transparent" />
        </div>
        <SpotlightCursor />
        <Providers>
          <RouteGate hideOn={DOCUMENT_ROUTES}>
            <NowPlaying />
          </RouteGate>
          {/* Before main, so it is first in the tab order as it is on screen. */}
          <SiteMenu works={WORK_MENU} />
          <main className="relative z-10">{children}</main>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}
