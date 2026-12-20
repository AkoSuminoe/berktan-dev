import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { buildBreadcrumbGraph, buildCvPersonGraph } from '@/lib/jsonld';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import CvSheet from '@/components/cv/CvSheet';
import Footer from '@/components/Footer';

/*
 * /cv is a destination, not a download.
 *
 * The QR code on Berktan's business card points here, so the route must render
 * the CV and nothing may start a file transfer on arrival: a stranger who
 * scans a card and gets a download prompt has learned nothing about him. The
 * PDF is one press away on the page instead.
 *
 * Indexed on purpose. "Berktan Solmaz CV" is a
 * query a recruiter actually types, and this is the page that should answer it.
 */

export const metadata: Metadata = buildMetadata({
  /* The full name as on the CV and LinkedIn, so a search for it lands here. */
  title: 'Yasin Berktan Solmaz | CV',
  absoluteTitle: true,
  description:
    'CV of Yasin Berktan Solmaz, a final year BEng Software Engineering student in London graduating in 2027. Backend and cloud work with Python, Django, FastAPI, Docker and Kubernetes, with links to the evidence. Readable here, downloadable as a one-page PDF.',
  path: '/cv',
  ogType: 'profile',
});

const CRUMBS = [
  { name: 'Home', path: '/' },
  { name: 'CV', path: '/cv' },
];

export default function CvPage() {
  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(CRUMBS)} />
      <JsonLd data={buildCvPersonGraph()} />

      {/*
        max-w-6xl puts the content edge on the xl column guides drawn in the
        root layout. Bottom padding clears the fixed dock plus the iOS home
        indicator, so the last line is never read through glass.
      */}
      <section className="pb-[calc(8.5rem+env(safe-area-inset-bottom))] pt-14 sm:pt-24 lg:pt-32">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="cv-actions">
            <Breadcrumbs
              items={[{ label: 'Home', href: '/' }, { label: 'CV' }]}
            />
          </div>
          <div className="mt-6 sm:mt-8">
            <CvSheet />
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
