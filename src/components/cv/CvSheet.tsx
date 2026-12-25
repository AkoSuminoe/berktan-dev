import { ArrowUpRight, Download, Github, Linkedin, Mail, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { cv, evidencedSkillIds, type CvEvidence, type CvStatus } from '@/lib/cv';
import pdfMeta from '@/lib/cv-pdf.json';
import * as stills from '@/lib/stills';
import Image from 'next/image';
import { Coverage, Logs, Pods, Radar } from './drawings';
import Seen from './Seen';
import Skills, { type SkillGroup } from './Skills';

/*
 * The CV, rendered as a page rather than offered as a file.
 *
 * A QR code on a business card lands here, so nothing may auto-download: the
 * first thing someone sees has to be the CV itself, readable on the phone they
 * scanned it with. The PDF is one press away and never a redirect.
 *
 * Shape (2026-12-25, after Berktan turned down the sheet of paper and the
 * skill rail nobody noticed):
 * - Header, with the four screening answers beside it.
 * - The stack, across the page. Resting on a skill opens a box right there
 *   (Skills.tsx).
 * - Experience as a dated list, projects as cards that show themselves, then
 *   the rest. One column on phones, in the same order.
 */

const STATUS_STYLES: Partial<Record<CvStatus, { label: string; className: string; dot: string }>> = {
  /* The one ongoing role: a static dot, no pill. Nothing pulses on a document. */
  now: {
    label: 'Now',
    className: 'text-glow',
    dot: 'h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_8px_rgba(130,143,255,0.6)]',
  },
  live: {
    label: 'Live',
    className:
      'rounded-full bg-glow/[0.10] px-2 py-0.5 text-glow shadow-[inset_0_0_0_1px_rgba(130,143,255,0.26)]',
    dot: 'h-1.5 w-1.5 rounded-full bg-glow',
  },
  /* Hollow dot: work exists, the result does not yet. */
  'in-progress': {
    label: 'In progress',
    className:
      'rounded-full bg-white/[0.045] px-2 py-0.5 text-ink-dim shadow-[inset_0_0_0_1px_rgba(255,255,255,0.09)]',
    dot: 'h-[5px] w-[5px] rounded-full shadow-[inset_0_0_0_1px_#9d9da7]',
  },
};

function Status({ status }: { status: CvStatus }) {
  const style = STATUS_STYLES[status];
  // Finished work carries no tag: completion is the baseline, and a tag on
  // every row would make the two that matter invisible.
  if (!style) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-[11px] leading-none ${style.className}`}
    >
      <span aria-hidden className={style.dot} />
      {style.label}
    </span>
  );
}

/** Bulleted line. The marker is a hairline rule, not a glyph: the site has no
 *  disc bullets anywhere else and a dash would break Hard Rule 5. */
function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="relative pl-5 text-[14.5px] leading-[1.62] text-ink-dim">
      <span aria-hidden className="absolute left-0 top-[0.72em] h-px w-2.5 bg-white/25" />
      {children}
    </li>
  );
}

const focusRing =
  'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 focus-visible:ring-offset-4 focus-visible:ring-offset-abyss';

const LABEL = 'text-2xl font-semibold tracking-tight text-ink sm:text-3xl';

function Evidence({ items = [], owner }: { items?: CvEvidence[]; owner: string }) {
  if (!items.length) return null;
  return (
    <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
      {items.map((item) => {
        const internal = item.href.startsWith('/');
        return (
          <li key={item.href}>
            <a
              href={item.href}
              {...(internal ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
              // "Case study" four times reads as one link to a screen reader
              // listing links; name what each one is about.
              aria-label={item.kind === 'case-study' ? `${owner}: case study` : undefined}
              className={`group inline-flex items-center gap-1 py-1.5 transition-colors duration-[280ms] ease-out-strong hover:text-ink ${focusRing} ${
                internal ? 'font-medium text-glow' : 'text-ink-dim'
              }`}
            >
              {item.kind === 'repo' ? 'GitHub' : item.display}
              <ArrowUpRight
                aria-hidden
                className="h-3.5 w-3.5 transition-transform duration-[280ms] ease-out-strong group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transform-none"
                strokeWidth={1.5}
              />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** A dated record: when on the left, what on the right. */
function Row({
  id,
  when,
  dateTime,
  status,
  title,
  meta,
  bullets,
  evidence,
}: {
  id: string;
  when: string;
  dateTime?: string;
  status?: CvStatus;
  title: string;
  meta: string;
  bullets: string[];
  evidence?: CvEvidence[];
}) {
  return (
    <article id={`cv-${id}`} className="cv-entry grid scroll-mt-28 gap-x-10 gap-y-2 lg:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex items-center gap-3 lg:block lg:pt-1">
        <p className="text-sm tabular-nums text-ink-dim">{dateTime ? <time dateTime={dateTime}>{when}</time> : when}</p>
        {status && (
          <p className="lg:mt-2">
            <Status status={status} />
          </p>
        )}
      </div>
      <div className="max-w-2xl">
        <h3 className="text-lg font-medium tracking-tight text-ink sm:text-xl">{title}</h3>
        <p className="mt-1 text-sm text-ink-dim">{meta}</p>
        {bullets.length > 0 && (
          <ul className="mt-4 space-y-2">
            {bullets.map((b) => (
              <Bullet key={b}>{b}</Bullet>
            ))}
          </ul>
        )}
        <Evidence items={evidence} owner={title.split(',')[0]} />
      </div>
    </article>
  );
}

const Still = ({ src, look }: { src: (typeof stills)['whisper']; look: string }) => (
  <Image src={src} alt="" fill sizes="(min-width: 1024px) 540px, 100vw" className={look} />
);

/** What each project card shows above its words. */
const ART: Record<string, ReactNode> = {
  wattscale: Pods,
  'berktan-dev': <Still src={stills.laptopHero} look="-translate-x-[30%] translate-y-[7%] scale-[1.55] object-cover" />,
  vigil: Logs,
  whisper: <Still src={stills.whisper} look="object-contain p-4" />,
  cs2: Coverage,
  radarwake: Radar,
};

function Section({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="cv-section mt-24 scroll-mt-24 lg:mt-32">
      <h2 id={`${id}-h`} className={LABEL}>
        {label}
      </h2>
      {children}
    </section>
  );
}

const CONTACT_ICONS = { LinkedIn: Linkedin, GitHub: Github } as const;

/* Server-side join of skills to the entries that back them up. */
function skillGroups(): SkillGroup[] {
  const entries = [
    ...cv.experience.map((r) => ({ id: r.id, label: r.short ?? r.role, uses: r.uses })),
    ...cv.projects.map((p) => ({ id: p.id, label: p.name.split(',')[0], uses: p.uses })),
    { id: cv.education.id, label: 'My degree', uses: cv.education.uses },
  ];
  const evidenced = evidencedSkillIds();
  return cv.skills.map((group) => ({
    label: group.label,
    skills: group.skills.map(({ id, label }) => ({
      id,
      label,
      used: evidenced.has(id)
        ? entries.filter((e) => e.uses.includes(id)).map((e) => ({ id: `cv-${e.id}`, label: e.label }))
        : [],
    })),
  }));
}

export default function CvSheet() {
  return (
    <div className="cv-sheet">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-end lg:gap-16">
      <header>
        <h1 className="text-4xl font-semibold leading-[1.02] tracking-tighter text-ink sm:text-5xl lg:text-6xl">
          {cv.name}.
        </h1>
        <p className="mt-4 max-w-2xl text-balance text-base leading-relaxed text-ink-dim sm:text-lg">{cv.headline}</p>

        {/* Contact rail. Mono, because it is metadata rather than prose. The
            padding gives each link a ~44px hit area without changing rhythm.
            Below sm the location is left out: the brief says
            London, and without it every row keeps ~20% slack, so the mono font
            swapping in cannot change how many rows the rail wraps to (CLS). */}
        <ul className="mt-4 flex flex-wrap items-center lg:flex-nowrap lg:whitespace-nowrap gap-x-5 font-mono text-xs text-ink-dim">
          <li className="flex items-center gap-2 py-2.5 max-sm:hidden">
            <MapPin aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />
            {cv.location}
          </li>
          <li>
            <a
              href={`mailto:${cv.email}`}
              className={`flex items-center gap-2 py-2.5 transition-colors duration-[280ms] ease-out-strong hover:text-ink ${focusRing}`}
            >
              <Mail aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />
              {cv.email}
            </a>
          </li>
          {cv.links
            .filter((link) => link.label !== 'Website')
            .map((link) => {
              const Icon = CONTACT_ICONS[link.label as keyof typeof CONTACT_ICONS];
              return (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer me"
                    aria-label={`${link.label}: ${link.display}`}
                    className={`flex items-center gap-2 py-2.5 transition-colors duration-[280ms] ease-out-strong hover:text-ink ${focusRing}`}
                  >
                    {Icon && <Icon aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />}
                    {link.display?.replace(/^(linkedin|github)\.com\//, '')}
                  </a>
                </li>
              );
            })}
        </ul>

        {/* One action row. Primary pill grammar, copied from the Hero CTA. */}
        <div className="cv-actions mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a
            href={cv.pdfPath}
            download
            className="group inline-flex items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-sm font-medium text-abyss transition-transform duration-[280ms] ease-out-strong hover:scale-[1.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 focus-visible:ring-offset-4 focus-visible:ring-offset-abyss active:scale-[0.975] active:duration-[120ms] motion-reduce:transform-none"
          >
            Download PDF
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-abyss/10 transition-transform duration-[280ms] ease-out-strong group-hover:translate-y-px motion-reduce:transform-none">
              <Download aria-hidden className="h-4 w-4" strokeWidth={1.5} />
            </span>
          </a>
          <a
            href={cv.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
            className={`group hidden items-center gap-2 text-sm font-medium text-ink-dim transition-colors duration-[280ms] ease-out-strong hover:text-ink sm:inline-flex ${focusRing}`}
          >
            Open in a new tab
            <ArrowUpRight
              aria-hidden
              className="h-4 w-4 transition-transform duration-[280ms] ease-out-strong group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transform-none"
              strokeWidth={1.5}
            />
          </a>
          <p className="font-mono text-xs text-ink-dim">
            {pdfMeta.pages === 1 ? 'One page' : `${pdfMeta.pages} pages`}, {pdfMeta.kb} KB · updated{' '}
            <time dateTime={cv.updatedIso}>{cv.updated}</time>
          </p>
        </div>
      </header>

        <div className="bezel !rounded-2xl !p-1">
          <dl className="bezel-core grid grid-cols-2 gap-x-6 gap-y-5 !rounded-[12px] px-5 py-5 lg:grid-cols-1 lg:gap-y-4">
            {cv.brief.map((item) => (
              <div key={item.label} className="min-w-0">
                <dt className="text-[13px] text-ink-dim">{item.label}</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-ink">
                  {item.value}
                  <span className="block text-[13px] font-normal leading-snug text-ink-dim">{item.detail}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <Section id="stack" label="Stack">
        <p className="cv-actions mt-3 text-base text-ink-dim">
          <span className="[@media(pointer:coarse)]:hidden">Hover over a skill</span>
          <span className="hidden [@media(pointer:coarse)]:inline">Press a skill</span> to see what I did with it.
        </p>
        <Skills groups={skillGroups()} />
      </Section>

      <Section id="experience" label="Experience">
        <div className="mt-10 space-y-14">
          {cv.experience.map((role) => (
            <Row
              key={role.id}
              id={role.id}
              title={role.role}
              status={role.end === null ? 'now' : undefined}
              when={role.period}
              /* HTML has no valid month-range datetime, so only an open role
                 (a single start month) gets a <time>. */
              dateTime={role.end === null ? role.start : undefined}
              meta={`${role.company}, ${role.location}`}
              bullets={role.bullets}
              evidence={role.evidence}
            />
          ))}
        </div>
      </Section>

      <Section id="projects" label="Projects">
        <div className="mt-10 grid gap-x-8 gap-y-14 md:grid-cols-2">
          {cv.projects.map((project) => (
            <article key={project.id} id={`cv-${project.id}`} className="cv-entry scroll-mt-28">
              <div aria-hidden="true" className="cv-art">
                <Seen className="h-full w-full">{ART[project.id]}</Seen>
              </div>
              <h3 className="mt-5 text-lg font-medium leading-snug tracking-tight text-ink sm:text-xl">
                {project.name.split(',')[0]}
                {project.name.includes(',') && (
                  <span className="text-ink-dim">,{project.name.split(',').slice(1).join(',')}</span>
                )}
              </h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-dim">
                <Status status={project.status} />
                {project.context}
              </p>
              <ul className="mt-4 space-y-2">
                {project.bullets.map((b) => (
                  <Bullet key={b}>{b}</Bullet>
                ))}
              </ul>
              <p className="mt-4 text-[13px] leading-relaxed text-ink-dim">{project.stack}</p>
              <Evidence items={project.evidence} owner={project.name.split(',')[0]} />
            </article>
          ))}
        </div>
      </Section>

      <Section id="education" label="Education">
        <div className="mt-10">
          <Row
            id={cv.education.id}
            title={cv.education.degree}
            when={cv.education.period}
            meta={`${cv.education.university}, ${cv.education.location}. ${cv.education.grade}.`}
            bullets={cv.education.lines}
          />
        </div>
      </Section>

      <div className="grid gap-x-16 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section id="achievements" label="Achievements">
          <ul className="mt-6 space-y-3">
            {cv.achievements.map((line) => (
              <Bullet key={line}>{line}</Bullet>
            ))}
          </ul>
        </Section>
        <Section id="interests" label="Interests">
          <p className="mt-6 text-[15px] leading-relaxed text-ink-dim">{cv.interests}</p>
        </Section>
      </div>
    </div>
  );
}
