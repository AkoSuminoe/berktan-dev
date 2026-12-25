'use client';

import { motion } from 'framer-motion';
import Pill from '@/components/ui/Pill';

const ease: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function About() {
  return (
    <section id="about" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="lg:ml-[calc(100%/3)]">
        {/* No entrance: this is the page's largest paint, so it has to be there
            in the first one. */}
        <p
          className="max-w-3xl text-lg sm:text-xl lg:text-2xl leading-relaxed tracking-tight text-ink-dim"
        >
          Based in London, finishing a BEng in Software Engineering at the
          University of Westminster and graduating in 2027. Alongside it I
          turn our winning hackathon design into a hydroponics prototype as a
          student researcher, build an energy-aware Kubernetes autoscaler for
          my final year project, and run this site on my own home server.
          Until December 2026 I wrote Django backends as an intern at
          Volinor.
        </p>

        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, delay: 0.08, ease }}
          className="mt-10 flex flex-wrap items-center gap-4"
        >
          <Pill href="/work">Read the case studies</Pill>
          {/* The same record on one page, for whoever wants the summary. */}
          <Pill href="/cv">Read the CV</Pill>
        </motion.div>
        </div>
      </div>
    </section>
  );
}
