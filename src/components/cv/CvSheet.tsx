import { ArrowUpRight, Download, Eye, Github, Linkedin, Mail, MapPin } from 'lucide-react';
import {
  cv,
  evidencedSkillIds,
  type CvEvidence,
  type CvStatus,
} from '@/lib/cv';
import pdfMeta from '@/lib/cv-pdf.json';
import CvDesk from '@/components/cv/CvDesk';
import CvTrace, { type TraceGroup } from '@/components/cv/CvTrace';

/*
 * The CV, rendered as a page rather than offered as a file.
 *
 * A QR code on a business card lands here, so nothing may auto-download: the
 * first thing someone sees has to be the CV itself, readable on the phone they
 * scanned it with. The PDF is one press away and never a redirect.
 *
 * Shape (decided 2026-12-20 by a design review, see AI_MEMORY.md):
 * - Header, then a compact brief strip with the four screening answers a
 *   graduate recruiter looks for first. It is the only bezel on the page: a
 *   2,400px bezel stops reading as an object and starts reading as a wall.
 * - A ledger on the canvas: one split on lg (a sticky Stack rail, the record
 *   beside it), one column on phones. Sections and the rail are direct
 *   children of ONE grid, authored in phone order (Experience, Projects,
 *   Stack, Education, ...). Desktop places the rail in column one across all
 *   rows. That keeps DOM, reading and focus order identical to what a phone
 *   shows, instead of sending a keyboard user through 25 skills before the
 *   first job.
 * - The paper (CvDesk): from xl up, a sheet of A4 in 3D stands beside the CV
 *   and a preview tab opens in front of it when an entry with one is hovered.
 *   It is last in the DOM and adds nothing the text does not say. Narrower
 *   screens get no paper; their Preview buttons open inside the entry.
 * - "Stack, with receipts": the rail is CvTrace. Pressing a skill lights the entries that evidence it and lists
 *   them as jump links. Nothing is ever hidden or dimmed, so Ctrl+F, print and
 *   contrast are untouched.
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

/** Entries that have something to show. Same ids as in previews.tsx. */
const PREVIEWED = new Set(['volinor-backend', 'wattscale', 'berktan-dev', 'vigil', 'whisper', 'cs2', 'radarwake']);

/** Words worth explaining where they stand, in the one entry that uses them. */
const TERMS: Record<string, string> = { PPO: 'ppo', Kepler: 'kepler' };

function withTerms(text: string) {
  return text.split(/\b(PPO|Kepler)\b/).map((part, i) =>
    TERMS[part] ? (
      <button
        key={i}
        type="button"
        data-preview={TERMS[part]}
        data-preview-pin={TERMS[part]}
        aria-expanded="false"
        className="cv-term"
      >
        {part}
      </button>
    ) : (
      part
    ),
  );
}

function Evidence({ items = [], owner, id }: { items?: CvEvidence[]; owner: string; id: string }) {
  const preview = PREVIEWED.has(id);
  if (!items.length && !preview) return null;
  return (
    <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
      {preview && (
        <li className="cv-actions">
          <button
            type="button"
            data-preview-pin={id}
            aria-expanded="false"
            aria-label={`Preview ${owner}`}
            className="cv-peek"
          >
            <Eye aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />
            Preview
          </button>
        </li>
      )}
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
              className={`group inline-flex items-center gap-1 py-1 transition-colors duration-[280ms] ease-out-strong ${focusRing} ${
                internal
                  ? 'font-medium text-glow hover:text-ink'
                  : 'font-mono text-ink-dim hover:text-ink'
              }`}
            >
              {item.display}
              <ArrowUpRight
                aria-hidden
                className="h-3 w-3 transition-transform duration-[280ms] ease-out-strong group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transform-none"
                strokeWidth={1.5}
              />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** One record in the ledger: title and date on one baseline, everything else under it. */
function Entry({
  id,
  uses,
  title,
  status,
  when,
  dateTime,
  meta,
  bullets,
  evidence,
}: {
  id: string;
  uses: string[];
  title: string;
  status?: CvStatus;
  when?: string;
  dateTime?: string;
  meta: string;
  bullets: string[];
  evidence?: CvEvidence[];
}) {
  return (
    <article id={`cv-${id}`} data-uses={uses.join(' ')} className="cv-entry relative scroll-mt-28"
      data-preview={PREVIEWED.has(id) ? id : undefined}
    >
      {/* Lit by CvTrace when a pressed skill is evidenced here. */}
      <span aria-hidden className="cv-trace-bar" />
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
        <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-base font-medium tracking-[-0.015em] text-ink sm:text-[17px]">
          {title}
          {status && <Status status={status} />}
        </h3>
        {when && (
          <p className="shrink-0 font-mono text-xs tabular-nums text-ink-dim">
            {dateTime ? <time dateTime={dateTime}>{when}</time> : when}
          </p>
        )}
      </div>
      <p className="mt-1 font-mono text-xs leading-relaxed text-ink-dim">{meta}</p>
      {bullets.length > 0 && (
        <ul className="mt-3 space-y-2">
          {bullets.map((b) => (
            <Bullet key={b}>{id === 'wattscale' ? withTerms(b) : b}</Bullet>
          ))}
        </ul>
      )}
      <Evidence items={evidence} owner={title.split(',')[0]} id={id} />
      {PREVIEWED.has(id) && (
        <div data-preview-slot={id === 'wattscale' ? 'wattscale ppo kepler' : id} className="cv-actions" />
      )}
    </article>
  );
}

function Section({
  id,
  label,
  className = '',
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className={`cv-section min-w-0 scroll-mt-24 lg:col-start-2 ${className}`}
    >
      <h2
        id={`${id}-h`}
        className="font-mono text-xs uppercase tracking-[0.16em] text-ink-dim"
      >
        {label}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

const CONTACT_ICONS = { LinkedIn: Linkedin, GitHub: Github } as const;

/* Server-side join of skills to the entries that evidence them. */
function traceGroups(): TraceGroup[] {
  const entries = [
    ...cv.experience.map((r) => ({ id: r.id, label: r.short ?? r.role, uses: r.uses })),
    ...cv.projects.map((p) => ({ id: p.id, label: p.name.split(',')[0], uses: p.uses })),
    { id: cv.education.id, label: 'BEng, Database Systems module', uses: cv.education.uses },
  ];
  const evidenced = evidencedSkillIds();
  return cv.skills.map((group) => ({
    label: group.label,
    skills: group.skills.map((skill) => ({
      id: skill.id,
      label: skill.label,
      receipts: evidenced.has(skill.id)
        ? entries
            .filter((e) => e.uses.includes(skill.id))
            .map((e) => ({ id: `cv-${e.id}`, label: e.label }))
        : [],
    })),
  }));
}

export default function CvSheet() {
  return (
    <div className="cv-sheet xl:grid xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-x-12">
      {/* ------------------------------------------------------------ header */}
      <header className="xl:col-start-1">
        <h1 className="text-4xl font-semibold leading-[1.02] tracking-tighter text-ink sm:text-5xl lg:text-[3.5rem]">
          {cv.name}.
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-[1.55] text-ink-dim sm:text-base">
          {cv.headline}
        </p>

        {/* Contact rail. Mono, because it is metadata rather than prose. The
            padding gives each link a ~44px hit area without changing rhythm.
            Below sm the location is left out: the brief right underneath says
            London, and without it every row keeps ~20% slack, so the mono font
            swapping in cannot change how many rows the rail wraps to (CLS). */}
        <ul className="mt-4 flex flex-wrap items-center gap-x-5 font-mono text-xs text-ink-dim">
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

      {/* ------------------------------------------------------------- brief */}
      <div className="bezel mt-8 !rounded-2xl !p-1 xl:col-start-1">
        <dl className="bezel-core grid grid-cols-2 gap-x-6 gap-y-5 !rounded-[12px] px-5 py-4 sm:px-7 sm:py-5 lg:grid-cols-4 lg:gap-x-0 xl:grid-cols-2 xl:gap-x-6">
          {cv.brief.map((item) => (
            <div
              key={item.label}
              className="min-w-0 lg:pl-7 lg:shadow-[inset_1px_0_0_0_rgba(255,255,255,0.06)] lg:first:pl-0 lg:first:shadow-none xl:pl-0 xl:shadow-none"
            >
              <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-dim">
                {item.label}
              </dt>
              <dd className="mt-1.5 text-sm font-medium text-ink">{item.value}</dd>
              <dd className="mt-0.5 text-[13px] leading-snug text-ink-dim">{item.detail}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* ------------------------------------------------------------ ledger */}
      <div
        id="cv-ledger"
        className="mt-14 grid grid-cols-1 gap-y-14 lg:mt-20 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-x-16 xl:col-start-1 xl:mt-16 xl:grid-cols-[13.5rem_minmax(0,1fr)] xl:gap-x-11"
      >
        <Section id="experience" label="Experience">
          <div className="space-y-9">
            {cv.experience.map((role) => (
              <Entry
                key={role.id}
                id={role.id}
                uses={role.uses}
                title={role.role}
                status={role.end === null ? 'now' : undefined}
                when={role.period}
                /* HTML has no valid month-range datetime, so only an open
                   role (a single start month) gets a <time>. */
                dateTime={role.end === null ? role.start : undefined}
                meta={`${role.company} · ${role.location}`}
                bullets={role.bullets}
                evidence={role.evidence}
              />
            ))}
          </div>
        </Section>

        <Section id="projects" label="Projects">
          <div className="space-y-9">
            {cv.projects.map((project) => (
              <Entry
                key={project.id}
                id={project.id}
                uses={project.uses}
                title={project.name}
                status={project.status}
                when={project.context}
                meta={project.stack}
                bullets={project.bullets}
                evidence={project.evidence}
              />
            ))}
          </div>
        </Section>

        {/* Third in the DOM (phone order), first column on desktop. */}
        <aside
          id="stack"
          aria-labelledby="stack-h"
          className="cv-section min-w-0 scroll-mt-24 lg:col-start-1 lg:row-span-5 lg:row-start-1"
        >
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pb-4 no-scrollbar">
            <h2 id="stack-h" className="font-mono text-xs uppercase tracking-[0.16em] text-ink-dim">
              Stack, with receipts
            </h2>
            <p className="cv-trace-hint mt-3 text-[13px] leading-relaxed text-ink-dim">
              Press a skill to see where I used it.
            </p>
            <CvTrace groups={traceGroups()} />
          </div>
        </aside>

        <Section id="education" label="Education">
          <Entry
            id={cv.education.id}
            uses={cv.education.uses}
            title={cv.education.degree}
            when={cv.education.period}
            meta={`${cv.education.university} · ${cv.education.location} · ${cv.education.grade}`}
            bullets={cv.education.lines}
          />
        </Section>

        <Section id="achievements" label="Achievements">
          <ul className="space-y-2">
            {cv.achievements.map((line) => (
              <Bullet key={line}>{line}</Bullet>
            ))}
          </ul>
        </Section>

        <Section id="interests" label="Interests">
          <p className="text-[14.5px] leading-[1.62] text-ink-dim">{cv.interests}</p>
        </Section>
      </div>

      <CvDesk />
    </div>
  );
}
