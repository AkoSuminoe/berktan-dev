'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';

const ease: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function About() {
  return (
    <section id="about" className="py-28 sm:py-40">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <motion.p
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, ease }}
          className="text-2xl sm:text-3xl lg:text-4xl font-medium tracking-tight leading-snug text-ink-dim"
        >
          <span className="text-ink">
            I care about the details most people scroll past:
          </span>{' '}
          type, spacing, motion, and the engineering that keeps them fast.
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, delay: 0.15, ease }}
          className="mt-10 max-w-2xl text-base sm:text-lg leading-relaxed text-ink-dim"
        >
          Based in London, finishing a BEng in Software Engineering at the
          University of Westminster and graduating in 2027. Alongside it I
          turn our winning hackathon design into a hydroponics prototype as a
          student researcher, build an energy-aware Kubernetes autoscaler for
          my final year project, and run this site on my own home server.
          Until December 2026 I wrote Django backends as an intern at
          Volinor.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, delay: 0.24, ease }}
          className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3"
        >
          <Link
            href="/work"
            className="group inline-flex items-center gap-2 text-sm font-medium text-glow transition-colors duration-[280ms] ease-out-strong hover:text-ink"
          >
            Read the case studies
            <ArrowUpRight
              className="h-3.5 w-3.5 transition-transform duration-[280ms] ease-out-strong group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              strokeWidth={1.5}
            />
          </Link>
          {/* The same record on one page, for whoever wants the summary. */}
          <Link
            href="/cv"
            className="group inline-flex items-center gap-2 text-sm font-medium text-ink-dim transition-colors duration-[280ms] ease-out-strong hover:text-ink"
          >
            Read the CV
            <ArrowUpRight
              className="h-3.5 w-3.5 transition-transform duration-[280ms] ease-out-strong group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              strokeWidth={1.5}
            />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
