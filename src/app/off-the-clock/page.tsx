import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { buildBreadcrumbGraph } from '@/lib/jsonld';
import { hobbies } from '@/lib/hobbies';
import JsonLd from '@/components/JsonLd';
import PageHeader from '@/components/PageHeader';
import CinematicSection from '@/components/CinematicSection';
import HobbyRoom from '@/components/room/HobbyRoom';
import Footer from '@/components/Footer';

export const metadata: Metadata = buildMetadata({
  title: 'Off the clock',
  description:
    'What Berktan Solmaz does away from the keyboard: guitar, basketball, table tennis, billiards, soldering and anime.',
  path: '/off-the-clock',
  imagePath: '/og/off-the-clock.png',
});

const CRUMBS = [
  { name: 'Home', path: '/' },
  { name: 'Off the clock', path: '/off-the-clock' },
];

export default function OffTheClockPage() {
  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(CRUMBS)} />

      <PageHeader
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Off the clock' }]}
        title="Off the clock."
      >
        Six things I do when nothing is compiling.
      </PageHeader>

      <HobbyRoom />

      <CinematicSection>
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ul>
              {hobbies.map((hobby) => (
                <li
                  key={hobby.id}
                  id={hobby.id}
                  className="grid gap-x-10 gap-y-4 py-10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] sm:py-14 lg:grid-cols-2"
                >
                  <h2 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tighter leading-none text-ink">
                    {hobby.name}
                  </h2>
                  <div className="lg:pt-2">
                    <p className="max-w-md text-base sm:text-lg leading-relaxed text-ink-dim">
                      {hobby.line}
                    </p>
                    {hobby.details && (
                      <ul className="mt-5 space-y-1.5 font-mono text-xs text-ink-dim">
                        {hobby.details.map((detail) => (
                          <li key={detail}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </CinematicSection>

      <Footer />
    </>
  );
}
