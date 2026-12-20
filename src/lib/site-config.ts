import { Github, Linkedin, Mail } from 'lucide-react';

export const siteConfig = {
  name: 'Berktan',
  fullName: 'Berktan Solmaz',
  title: 'Graduate Software Engineer',
  /** Canonical origin. Everything that builds an absolute URL reads this. */
  url: 'https://berktan.dev',
  /* From the CV (v4, 2026-12-20), which is the source for every fact here. */
  bio: "I'm a final year BEng Software Engineering student at the University of Westminster in London, graduating in 2027, focused on backend and cloud infrastructure. I wrote around 90% of the Django backend for volinor.com as an intern at Volinor Defence and Technology, my final year project is an energy-aware reinforcement learning autoscaler on Kubernetes, and I run this site on my own home server.",
  email: 'hi@berktan.dev',
  location: 'London, UK',
  /** Central London, for the location widget and the Person schema. */
  coordinates: { latitude: 51.5072, longitude: -0.1276 },
  timeZone: 'Europe/London',
  /**
   * The placement year was cancelled on 2026-08-27, shortening the degree from
   * four years to three. Final year starts September 2026, graduation is
   * summer 2027. Every "graduate role" claim on the site rests on this date.
   */
  graduationYear: 2027,
  /**
   * Shown beside the contact form. A promise, not a fact, so it stays null
   * until Berktan commits to a number himself. The UI renders nothing when it
   * is null, the same way NowPlaying renders nothing when unconfigured.
   */
  responseTime: null as string | null,
  /**
   * Where "View CV" goes. The /cv route, not the file: a QR code on a business
   * card points at the same place, and a link that starts a download tells a
   * stranger nothing about him. The PDF is a press away once he is there.
   *
   * It stayed null for a while because a dead /cv.pdf pointer shipped once and
   * was removed, and because the DOCX still showed the old four-year
   * 2024 - 2028 period. Both are resolved: the CV was re-exported on
   * 2026-09-01 showing 2024 - 2027, and the PDF is committed under public/cv/.
   * The download path itself lives in `src/lib/cv.ts`, beside the content it
   * belongs to.
   */
  cvUrl: '/cv' as string | null,
  githubUsername: 'AkoSuminoe',
  available: true,
  /*
   * GitHub, LinkedIn and email. No X: Berktan does not use it, and lucide's
   * `X` export is the close glyph rather than the logo, so adding one would
   * mean hand-rolling an SVG outside the single icon family.
   */
  socialLinks: [
    { label: 'GitHub', href: 'https://github.com/AkoSuminoe', icon: Github },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/yasinberktansolmaz', icon: Linkedin },
    { label: 'Email', href: 'mailto:hi@berktan.dev', icon: Mail },
  ],
};

/*
 * True for a profile page on another origin, false for the mailto: entry.
 *
 * This distinction is load bearing in three places and was wrong in two of
 * them: target="_blank" on a mailto: leaves an orphan blank tab behind while
 * the mail client opens, rel="noopener" is meaningless on a scheme that opens
 * no window, and rel="me" only means anything pointing at a profile. It is
 * also the same predicate the Person schema uses to decide what belongs in
 * sameAs, which is defined as a reference page for the entity.
 */
export function isProfileLink(href: string): boolean {
  return href.startsWith('https://');
}

export type ExperienceItem = {
  id: string;
  role: string;
  company: string;
  period: string;
  location?: string;
  /** Renders as the full-width case-study slab in Experience.tsx. Exactly one. */
  featured?: boolean;
  /** An earlier role at the same company, shown as one line on the slab. */
  previously?: { role: string; period: string };
  achievements: string[];
};

export type EducationItem = {
  id: string;
  degree: string;
  university: string;
  period: string;
  highlights: string[];
};

/*
 * Brought in line with the CV (v3, 2026-12-06; v4 2026-12-20 ended the
 * Volinor internship in Dec 2026 and added the Swift line) on Berktan's decision. The
 * "Freelance Full Stack Developer, 2023 - Present" entry that used to sit here
 * was never on any CV and has been removed; do not bring it back without him.
 */
export const experience: ExperienceItem[] = [
  {
    id: 'volinor-backend',
    role: 'Full-Stack and Backend Developer Intern',
    company: 'Volinor Defence and Technology',
    period: 'Jun 2026 - Dec 2026',
    location: 'Turkey',
    // Featured because volinor.com, the slab's outbound link, is this role's work.
    featured: true,
    previously: {
      role: 'Software Development Specialist',
      period: 'May 2024 - Sep 2024',
    },
    achievements: [
      'Wrote around 90% of the backend for volinor.com in Django, first on-site and then remotely.',
      'Separated model, view and service classes, keeping logic like admin approval checks out of the views.',
      'Added Google OAuth login and email verification, with an admin-approved whitelist before access.',
      'Built the admin panel with product management, a pending-member queue and sign-up email alerts.',
      'Built an iOS app in Swift, and the BLE data pipeline for AimTrace, a Flutter IMU tracking app.',
    ],
  },
  {
    id: 'westminster-research',
    role: 'Student Researcher, Hydroponics Prototype',
    company: 'University of Westminster',
    period: 'Nov 2026 - Present',
    location: 'London',
    achievements: [
      'Paid part-time role after our hackathon win: building our hydroponic design into a working prototype, from pump wiring to control software.',
    ],
  },
];

export const education: EducationItem[] = [
  {
    id: 'edu1',
    degree: 'BEng Software Engineering',
    university: 'University of Westminster, London',
    /* Three years, not four: the placement year was cancelled 2026-08-27. */
    period: '2024 - 2027',
    highlights: [
      'Modules across concurrent programming, formal methods, machine learning, database systems and algorithms.',
      'Final year project: wattscale, comparing energy signals for a reinforcement learning autoscaler on Kubernetes (GKE).',
    ],
  },
];

/*
 * Every entry here must be something Berktan has actually shipped or studied.
 * Rebuilt 2026-12-06 from the technical skills section of his CV (v3), plus
 * React and Tailwind CSS, which this site's own public repo evidences. An
 * earlier session once padded this with GraphQL, tRPC, Prisma, AWS and others
 * he has never used. Do not add a technology to pad the row; a recruiter reads
 * this as a claim.
 */
export const skills = [
  ['Python', 'Java', 'SQL', 'TypeScript', 'JavaScript', 'Swift', 'C#', 'Dart', 'Django', 'Django REST Framework', 'FastAPI', 'REST APIs', 'OAuth'],
  ['Docker', 'Kubernetes', 'GKE', 'Linux', 'Cloudflare Tunnel', 'Git', 'Reinforcement Learning', 'PPO', 'Next.js', 'React', 'Tailwind CSS', 'Flutter', 'ESP32'],
];
