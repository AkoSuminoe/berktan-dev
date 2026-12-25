import { Suspense } from 'react';
import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { caseStudies } from '@/lib/case-studies';
import { buildBreadcrumbGraph } from '@/lib/jsonld';
import JsonLd from '@/components/JsonLd';
import PageHeader from '@/components/PageHeader';
import CaseStudyCard from '@/components/CaseStudyCard';
import RepoCardBars from '@/components/RepoCardBars';
import RepoFeed from '@/components/RepoFeed';
import CinematicSection from '@/components/CinematicSection';
import Footer from '@/components/Footer';

export const metadata: Metadata = buildMetadata({
  title: 'Work',
  description:
    'Case studies from Berktan Solmaz, software engineer in London: a defence technology internship, a self-hosted subtitle service, this site and a Python CLI.',
  path: '/work',
  imagePath: '/og/work.png',
});

const CRUMBS = [
  { name: 'Home', path: '/' },
  { name: 'Work', path: '/work' },
];

export default function WorkIndex() {
  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(CRUMBS)} />

      <PageHeader
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Work' }]}
        title="Selected work."
      >
        Case studies with enough behind them to be worth reading: what the
        problem actually was, what I did, and what changed. The rest of my
        public GitHub sits underneath.
      </PageHeader>

      <CinematicSection>
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="sr-only">Case studies</h2>
            <ul className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {caseStudies.map((study, index) => (
                <li
                  key={study.slug}
                  /* The leading study spans the row, and so does the last when
                     it would otherwise sit beside a hole. */
                  className={
                    index === 0 ||
                    (index === caseStudies.length - 1 && index % 2 === 1)
                      ? 'lg:col-span-2'
                      : ''
                  }
                >
                  <CaseStudyCard study={study} />
                </li>
              ))}
            </ul>

            <Suspense fallback={<RepoFeedSkeleton />}>
              <RepoFeed />
            </Suspense>
          </div>
        </section>
      </CinematicSection>

      <Footer />
    </>
  );
}

/* Same grid, same card, same height as what replaces it. */
function RepoFeedSkeleton() {
  return (
    <div
      aria-hidden
      className="mt-20 pt-14 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]"
    >
      <div className="mb-10 h-[7.25rem] sm:h-[2.375rem]" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`bezel h-56 ${i === 0 || i === 3 ? 'lg:col-span-2' : ''}`}
          >
            <div className="bezel-core h-full animate-pulse p-7 motion-reduce:animate-none sm:p-8">
              <RepoCardBars />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
