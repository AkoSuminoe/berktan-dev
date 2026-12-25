import { siteConfig } from '@/lib/site-config';
import Magnetic from '@/components/ui/Magnetic';
import Pill from '@/components/ui/Pill';

/* The home page's last word. The form itself lives on /contact. */
export default function ContactCta() {
  return (
    <section className="py-28 sm:py-40">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tighter leading-[1.05] text-ink">
          Let&apos;s work
          <br />
          together.
        </h2>
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
          <Magnetic>
            <Pill href="/contact" tone="light">
              Get in touch
            </Pill>
          </Magnetic>
          <a
            href={`mailto:${siteConfig.email}`}
            className="text-sm text-ink-dim transition-colors duration-[280ms] ease-out-strong hover:text-ink"
          >
            {siteConfig.email}
          </a>
        </div>
      </div>
    </section>
  );
}
