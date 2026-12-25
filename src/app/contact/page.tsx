import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { buildBreadcrumbGraph } from '@/lib/jsonld';
import JsonLd from '@/components/JsonLd';
import Breadcrumbs from '@/components/Breadcrumbs';
import Contact from '@/components/Contact';
import Footer from '@/components/Footer';

export const metadata: Metadata = buildMetadata({
  title: 'Contact',
  description:
    'Get in touch with Berktan Solmaz about graduate software engineering roles in London from 2027, or about a project.',
  path: '/contact',
  imagePath: '/og/contact.png',
});

const CRUMBS = [
  { name: 'Home', path: '/' },
  { name: 'Contact', path: '/contact' },
];

export default function ContactPage() {
  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(CRUMBS)} />
      <div className="mx-auto max-w-6xl px-4 pt-28 sm:px-6 sm:pt-36">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} />
      </div>
      <Contact />
      <Footer />
    </>
  );
}
