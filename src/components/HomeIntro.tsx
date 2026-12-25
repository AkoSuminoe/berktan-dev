import Pill from '@/components/ui/Pill';

/* The short version. The long one is /about. */
export default function HomeIntro() {
  return (
    <section className="py-28 sm:py-40">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <p className="text-2xl sm:text-3xl lg:text-4xl font-medium tracking-tight leading-snug text-ink-dim">
          <span className="text-ink">
            I care about the details most people scroll past:
          </span>{' '}
          type, spacing, motion, and the engineering that keeps them fast.
        </p>
        <Pill href="/about" className="mt-10">
          More about me
        </Pill>
      </div>
    </section>
  );
}
