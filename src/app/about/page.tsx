import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
import { buildBreadcrumbGraph, buildFaqGraph } from '@/lib/jsonld';
import JsonLd from '@/components/JsonLd';
import PageHeader from '@/components/PageHeader';
import About from '@/components/About';
import Journey from '@/components/journey/Journey';
import Experience from '@/components/Experience';
import SkillsMarquee from '@/components/SkillsMarquee';
import Faq from '@/components/Faq';
import CinematicSection from '@/components/CinematicSection';
import Footer from '@/components/Footer';

export const metadata: Metadata = buildMetadata({
  title: 'About',
  description:
    'Berktan Solmaz: final year software engineering student at the University of Westminster, London. Experience, education, skills and answers for hiring teams.',
  path: '/about',
  imagePath: '/og/about.png',
});

const CRUMBS = [
  { name: 'Home', path: '/' },
  { name: 'About', path: '/about' },
];

export default function AboutPage() {
  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(CRUMBS)} />
      <JsonLd data={buildFaqGraph()} />

      <PageHeader
        crumbs={[{ label: 'Home', href: '/' }, { label: 'About' }]}
        title="About me."
      >
        I like backend work, hardware, and interfaces that feel finished.
      </PageHeader>

      <CinematicSection>
        <About />
      </CinematicSection>
      <Journey />
      <CinematicSection>
        <Experience />
      </CinematicSection>
      <CinematicSection>
        <SkillsMarquee />
      </CinematicSection>
      <CinematicSection>
        <Faq />
      </CinematicSection>
      <Footer />
    </>
  );
}
