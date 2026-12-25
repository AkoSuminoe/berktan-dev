import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildMetadata } from '@/lib/seo';
import { caseStudies, getCaseStudy } from '@/lib/case-studies';
import { buildBreadcrumbGraph, buildCaseStudyGraph } from '@/lib/jsonld';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import CinematicSection from '@/components/CinematicSection';
import StudyScene from '@/components/StudyScene';
import LikeHeart from '@/components/LikeHeart';
import Footer from '@/components/Footer';
import Magnetic from '@/components/ui/Magnetic';
import Pill from '@/components/ui/Pill';

/* Every study is known at build time, so all three prerender. */
export function generateStaticParams() {
  return caseStudies.map((study) => ({ slug: study.slug }));
}

/*
 * Anything outside generateStaticParams 404s immediately instead of being
 * rendered on demand and then discarded. On a laptop origin that is the
 * difference between a cheap 404 and a render per bad URL a crawler tries.
 */
export const dynamicParams = false;

type PageProps = {
  // Next 15: params is a promise and has to be awaited.
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) return {};

  return buildMetadata({
    title: `${study.shortName} case study`,
    description: study.description,
    path: `/work/${study.slug}`,
    keywords: [...study.stack, `${study.name} case study`],
    ogType: 'article',
    imagePath: `/og/${study.slug}.png`,
  });
}

export default async function CaseStudyPage({ params }: PageProps) {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) notFound();

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Work', path: '/work' },
    { name: study.shortName, path: `/work/${study.slug}` },
  ];

  const sections = [
    { heading: 'Context', body: study.context },
    { heading: study.headings?.approach ?? 'What I did', body: study.approach },
    { heading: study.headings?.impact ?? 'What changed', body: study.impact },
  ].filter((section): section is { heading: string; body: string[] } =>
    Boolean(section.body?.length)
  );

  return (
    <>
      <JsonLd data={buildBreadcrumbGraph(crumbs)} />
      <JsonLd data={buildCaseStudyGraph(study)} />

      <article>
        <header className="relative overflow-hidden pt-28 sm:pt-36">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(46rem 30rem at 24% 30%, rgba(130,143,255,0.10) 0%, rgba(130,143,255,0.06) 26%, rgba(130,143,255,0.024) 48%, rgba(130,143,255,0.006) 70%, transparent 86%)',
            }}
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'Work', href: '/work' },
                { label: study.shortName },
              ]}
            />

            <p className="mt-8 text-xs font-medium uppercase tracking-[0.18em] text-ink-faint">
              Case study
            </p>

            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tighter leading-[1.03] text-ink">
              {study.name}
            </h1>

            <p className="mt-8 max-w-2xl text-lg sm:text-xl leading-relaxed text-ink-dim">
              {study.tagline}
            </p>

            <dl className="mt-12 grid max-w-3xl grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-ink-faint">
                  Role
                </dt>
                <dd className="mt-2 text-sm text-ink">{study.role}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-ink-faint">
                  Period
                </dt>
                <dd className="mt-2 font-mono text-sm text-ink">
                  {study.period}
                </dd>
              </div>
              {study.location && (
                <div>
                  <dt className="text-xs uppercase tracking-[0.16em] text-ink-faint">
                    Location
                  </dt>
                  <dd className="mt-2 text-sm text-ink">{study.location}</dd>
                </div>
              )}
            </dl>
          </div>
        </header>

        <StudyScene slug={study.slug} />

        <CinematicSection>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-20 sm:py-28">
            <div className="space-y-16 sm:space-y-20">
              {sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-ink-faint">
                    {section.heading}
                  </h2>
                  <div className="mt-6 max-w-2xl space-y-5">
                    {section.body.map((paragraph, index) => (
                      <p
                        key={index}
                        className="text-base sm:text-lg leading-relaxed text-ink-dim"
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </section>
              ))}

              <section>
                <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-ink-faint">
                  Built with
                </h2>
                <ul className="mt-6 flex flex-wrap gap-2">
                  {study.stack.map((item) => (
                    <li
                      key={item}
                      className="rounded-full bg-white/[0.045] px-3.5 py-1.5 text-xs text-ink-dim shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),inset_0_0_0_1px_rgba(255,255,255,0.05)]"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </section>

              {study.links.length > 0 && (
                <section>
                  <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-ink-faint">
                    Links
                  </h2>
                  <div className="mt-6 flex flex-wrap gap-3">
                    {study.links.map((link) => (
                      <Pill key={link.href} href={link.href} external>
                        {link.label}
                      </Pill>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="-ml-3 mt-16 sm:mt-20">
              <LikeHeart slug={study.slug} />
            </div>

            {/* The page ends pointing somewhere, never at a dead stop. */}
            <div className="mt-10 flex flex-wrap items-center gap-4 pt-12 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
              <Magnetic>
                <Pill href="/contact" tone="light">
                  Get in touch
                </Pill>
              </Magnetic>
              <Pill href="/work" arrow="on">
                All work
              </Pill>
            </div>
          </div>
        </CinematicSection>
      </article>

      <Footer />
    </>
  );
}
