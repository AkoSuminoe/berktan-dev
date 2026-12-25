import { caseStudies } from '@/lib/case-studies';
import CaseStudyCard from './CaseStudyCard';
import Rail from './ui/Rail';
import Pill from '@/components/ui/Pill';

/* The case studies as one row to push along. /work lists the same ones flat,
   with the rest of GitHub underneath. */
export default function FeaturedWork() {
  return (
    <section className="overflow-hidden py-24 sm:py-32">
      <Rail
        label="Case studies"
        header={
          <div>
            <h2 className="text-4xl sm:text-5xl font-semibold tracking-tighter text-ink">
              Selected work
            </h2>
            <Pill href="/work" className="mt-6">
              All work
            </Pill>
          </div>
        }
      >
        {caseStudies.map((study) => (
          <CaseStudyCard key={study.slug} study={study} className="h-full" />
        ))}
      </Rail>
    </section>
  );
}
