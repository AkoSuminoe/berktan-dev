import Hero from '@/components/Hero';
import HomeIntro from '@/components/HomeIntro';
import FeaturedWork from '@/components/FeaturedWork';
import ContactCta from '@/components/ContactCta';
import Footer from '@/components/Footer';
import CinematicSection from '@/components/CinematicSection';
import HashRedirect from '@/components/HashRedirect';
import { INTRO_SCRIPT } from '@/components/hero/intro-script';
import JsonLd from '@/components/JsonLd';
import { buildProfilePageGraph } from '@/lib/jsonld';

export default function Home() {
  return (
    <>
      <JsonLd data={buildProfilePageGraph()} />
      <HashRedirect />
      <Hero />
      {/* After the hero, because it looks the elements up as it is parsed. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <CinematicSection>
        <HomeIntro />
      </CinematicSection>
      <CinematicSection>
        <FeaturedWork />
      </CinematicSection>
      <CinematicSection>
        <ContactCta />
      </CinematicSection>
      <Footer />
    </>
  );
}
