import type { Metadata } from 'next';
import Image from 'next/image';
import { buildMetadata } from '@/lib/seo';
import { buildBreadcrumbGraph } from '@/lib/jsonld';
import * as stills from '@/lib/stills';
import JsonLd from '@/components/JsonLd';
import PageHeader from '@/components/PageHeader';
import GlassCard from '@/components/GlassCard';
import PcLab from '@/components/pc/PcLab';
import LoadTest from '@/components/lab/LoadTest';
import DoomCard from '@/components/DoomCard';
import CinematicSection from '@/components/CinematicSection';
import Footer from '@/components/Footer';
import Pill from '@/components/ui/Pill';

export const metadata: Metadata = buildMetadata({
  title: 'Lab',
  description:
    'Live demos by Berktan Solmaz: a desktop PC to take apart, a Whisper subtitle generator running on a home server, and DOOM in the browser.',
  path: '/lab',
  imagePath: '/og/lab.png',
});

const CRUMBS = [
  { name: 'Home', path: '/' },
  { name: 'Lab', path: '/lab' },
];

export default function LabPage() {
  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(CRUMBS)} />

      <PageHeader
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Lab' }]}
        title="Lab."
      >
        Things you can use, not just read about. Open one and have a play.
      </PageHeader>

      <PcLab />

      <CinematicSection>
        <section className="py-16 sm:py-24">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 sm:px-6 lg:grid-cols-12">
            {/* A plain anchor: in production /whisper sends the visitor on to
                its own hostname, which a client-side navigation cannot. */}
            <a
              href="/whisper"
              className="group/link block rounded-[2rem] lg:col-span-7"
            >
              <GlassCard className="h-full">
                <div className="flex h-full flex-col">
                  <Image
                    src={stills.whisper}
                    alt=""
                    sizes="(min-width: 1024px) 600px, 90vw"
                    className="my-auto h-auto w-full"
                  />
                  <h2 className="mt-6 text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                    Subtitle generator
                  </h2>
                  <p className="mt-3 max-w-md text-sm sm:text-base leading-relaxed text-ink-dim">
                    Drop in a video or an audio file and get a cleaned SRT
                    back. Whisper large-v3 does the listening, and nothing you
                    upload is kept.
                  </p>
                  <div className="mt-auto pt-6">
                    <Pill>Open the demo</Pill>
                  </div>
                </div>
              </GlassCard>
            </a>

            <div id="doom" className="lg:col-span-5">
              <DoomCard />
            </div>

            <div className="lg:col-span-12">
              <LoadTest />
            </div>

            <div className="lg:col-span-12">
              <GlassCard>
                <h2 className="text-xl font-semibold tracking-tight text-ink">
                  The machine behind it
                </h2>
                <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-ink-dim">
                  An MSI GF65 Thin 10UE laptop in my flat. It serves this page
                  and runs the subtitle generator.
                </p>
              </GlassCard>
            </div>
          </div>
        </section>
      </CinematicSection>

      <Footer />
    </>
  );
}
