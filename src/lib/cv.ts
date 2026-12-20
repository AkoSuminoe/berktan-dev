/*
 * The CV, as data. The single source for /cv, the downloadable PDF
 * (`npm run cv:pdf`), llms.txt and the CV Person graph.
 *
 * Content comes from `Desktop/IS BASVURU SEYSI/Yasin_Berktan_Solmaz_CV_v4.docx`
 * (2026-12-20), refined for clarity on 2026-12-20 without adding facts. The
 * private DOCX (v5, which also carries the phone number) was updated to the
 * same wording; v4 is kept untouched as the backup. Since 2026-12-20 the public
 * PDF is generated FROM this file rather than exported from Word, so the page
 * and the download cannot drift apart again (they did: the v3 PDF still said
 * "Kepler measurements" and listed the Volinor internship as current).
 *
 * This file must stay import-free and use only erasable TypeScript, because
 * `scripts/generate-cv-pdf.mjs` loads it directly with Node's type stripping.
 *
 * Transcription conventions: "to" for ranges and "and" for "&", because the
 * site copy carries no en dashes (Hard Rule 5); "Volinor" rather than the CV's
 * dotted-capital "VOLİNOR", which also keeps U+0130 out of ATS parsers.
 *
 * Status words are claims and are chosen narrowly:
 * - `now`: an ongoing role.
 * - `live`: reachable on the internet today.
 * - `in-progress`: being built; nothing about it may be stated as a result.
 * - `shipped`: finished and public.
 * - `built`: finished hardware or software that is not hosted anywhere.
 *
 * The mobile number on the DOCX is deliberately absent, from the page AND the
 * generated PDF: both are public and indexed, a scraped number cannot be
 * un-scraped, and the business card the QR code is printed on carries it.
 */

export type CvLink = {
  label: string;
  href: string;
  /** Shown instead of the href. Keeps "https://" out of the UI. */
  display?: string;
};

/** Stable ids, so entries can name the skills they evidence. */
export type CvSkill = {
  id: string;
  label: string;
  /** ATS-friendly spelling for the PDF, where it differs from the label. */
  pdf?: string;
};

export type CvSkillGroup = { label: string; skills: CvSkill[] };

export type CvStatus = 'now' | 'live' | 'in-progress' | 'shipped' | 'built';

export type CvEvidence = {
  kind: 'case-study' | 'live' | 'repo';
  href: string;
  /** Visible text on the page and in the PDF. */
  display: string;
};

export type CvRole = {
  id: string;
  role: string;
  company: string;
  location: string;
  /** YYYY-MM, for <time dateTime>. */
  start: string;
  /** YYYY-MM, or null while the role is ongoing. */
  end: string | null;
  /** Human period. Kept beside start/end so the wording stays editorial. */
  period: string;
  /** How the role is named in a list of receipts, where the employer matters. */
  short?: string;
  /** May be empty: the CV lists some roles on a single line. */
  bullets: string[];
  /** Skill ids this role is evidence for. */
  uses: string[];
  evidence?: CvEvidence[];
};

export type CvProject = {
  id: string;
  name: string;
  /** Where it came from, e.g. the final year project or a hackathon. */
  context?: string;
  status: CvStatus;
  stack: string;
  bullets: string[];
  uses: string[];
  evidence?: CvEvidence[];
};

export const cv = {
  name: 'Yasin Berktan Solmaz',
  /** One line under the name. Not a summary, a label. */
  headline:
    'Final year BEng Software Engineering at the University of Westminster. Backend, cloud and infrastructure.',
  location: 'London, UK',
  /*
   * The address printed on the CV itself, so the page, the PDF and the DOCX
   * agree. The site's own funnel is hi@berktan.dev; if that becomes the one
   * address, change it in the DOCX first and then here.
   */
  email: 'yasinberktansolmaz@outlook.com',
  links: [
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/yasinberktansolmaz/',
      display: 'linkedin.com/in/yasinberktansolmaz',
    },
    {
      label: 'GitHub',
      href: 'https://github.com/AkoSuminoe',
      display: 'github.com/AkoSuminoe',
    },
    {
      label: 'Website',
      href: 'https://berktan.dev',
      display: 'berktan.dev',
    },
  ] satisfies CvLink[],

  /** Root-relative. The file is committed, so this can never 404. */
  pdfPath: '/cv/yasin-berktan-solmaz-cv.pdf',
  /** Shown as the "as of" line, so an old print is obvious. */
  updated: 'December 2026',
  /** The same date, machine readable, for the sitemap's lastmod and the PDF. */
  updatedIso: '2026-12-20',

  /*
   * The four screening answers a graduate recruiter looks for first. Every
   * value is already published by Berktan: the degree and grade on the CV,
   * the right-to-work line in his own FAQ (src/lib/faq.ts).
   */
  brief: [
    { label: 'Graduating', value: 'Summer 2027', detail: 'BEng, expected 2:1' },
    { label: 'Focus', value: 'Backend and cloud', detail: 'Infrastructure, AI and ML' },
    { label: 'Looking for', value: 'Graduate SWE roles', detail: 'London, hybrid or on-site' },
    /* His own FAQ wording (src/lib/faq.ts), not a paraphrase of it. */
    { label: 'Right to work', value: 'Graduate Route eligible', detail: 'Valid UK Student Visa' },
  ],

  summary:
    'Final year Software Engineering student focused on backend and cloud infrastructure. Wrote around 90% of the Django backend behind volinor.com, run my own self-hosted server, and am building an energy-aware reinforcement learning autoscaler on Kubernetes (GKE) for my final year project.',

  /*
   * A skill with no entry in any `uses` list renders as plain text, not as a
   * trace button: nothing on this CV evidences it beyond the degree, and a
   * button that lights up nothing would be a claim without a receipt.
   */
  skills: [
    {
      label: 'Languages',
      skills: [
        { id: 'python', label: 'Python' },
        { id: 'java', label: 'Java' },
        { id: 'sql', label: 'SQL' },
        { id: 'typescript', label: 'TypeScript and JavaScript', pdf: 'TypeScript, JavaScript' },
        { id: 'swift', label: 'Swift' },
        { id: 'dart', label: 'Dart' },
        { id: 'csharp', label: 'C#' },
      ],
    },
    {
      label: 'Backend',
      skills: [
        { id: 'django', label: 'Django and DRF', pdf: 'Django, Django REST Framework' },
        { id: 'fastapi', label: 'FastAPI' },
        { id: 'rest', label: 'REST APIs' },
        { id: 'oauth', label: 'OAuth' },
      ],
    },
    {
      label: 'Cloud and infrastructure',
      skills: [
        { id: 'docker', label: 'Docker' },
        { id: 'kubernetes', label: 'Kubernetes (GKE)', pdf: 'Kubernetes, GKE' },
        { id: 'linux', label: 'Linux' },
        { id: 'caddy', label: 'Caddy' },
        { id: 'cloudflare', label: 'Cloudflare Tunnel' },
        { id: 'git', label: 'Git' },
      ],
    },
    {
      label: 'ML and AI',
      skills: [
        {
          id: 'rl',
          label: 'Reinforcement learning (PPO)',
          pdf: 'Reinforcement learning, PPO, Stable-Baselines3, Gymnasium',
        },
        { id: 'kepler', label: 'Kepler' },
        { id: 'adk', label: 'Google ADK' },
        { id: 'whisper', label: 'OpenAI Whisper' },
      ],
    },
    {
      label: 'Frontend, mobile and hardware',
      skills: [
        { id: 'nextjs', label: 'Next.js' },
        { id: 'flutter', label: 'Flutter' },
        { id: 'esp32', label: 'ESP32' },
      ],
    },
  ] satisfies CvSkillGroup[] as CvSkillGroup[],

  /* Reverse chronological by end date, which is what tenure parsers expect. */
  experience: [
    {
      id: 'westminster-research',
      role: 'Student Researcher (Hydroponics Prototype)',
      company: 'University of Westminster',
      location: 'London',
      start: '2026-11',
      end: null,
      period: 'Nov 2026 to present',
      bullets: [
        "Paid part-time role following our hackathon win: turning the team's hydroponic design into a working prototype.",
      ],
      uses: [],
    },
    {
      id: 'volinor-backend',
      role: 'Full-Stack and Backend Developer Intern',
      company: 'Volinor Defence and Technology Inc.',
      location: 'Turkey',
      start: '2026-06',
      end: '2026-12',
      period: 'Jun 2026 to Dec 2026',
      short: 'Volinor backend internship',
      bullets: [
        'Wrote around 90% of the Django backend for volinor.com, first on-site and then remotely.',
        'Separated model, view and service layers, keeping rules such as admin approval checks out of the views.',
        'Added Google OAuth login and email verification, gated by an admin-approved whitelist before access.',
        'Built the admin panel: product management, a pending-member approval queue and sign-up email alerts.',
        'Built an iOS app in Swift, and the BLE data pipeline for AimTrace, a Flutter IMU tracking app.',
      ],
      uses: ['python', 'django', 'rest', 'oauth', 'swift', 'dart', 'flutter'],
      evidence: [
        { kind: 'case-study', href: '/work/volinor', display: 'Case study' },
        { kind: 'live', href: 'https://volinor.com', display: 'volinor.com' },
      ],
    },
    {
      id: 'waitrose',
      role: 'Customer Assistant',
      company: 'Waitrose and Partners',
      location: 'London',
      start: '2025-03',
      end: '2025-06',
      period: 'Mar 2025 to Jun 2025',
      bullets: [],
      uses: [],
    },
    {
      id: 'volinor-spec',
      role: 'Software Development Specialist',
      company: 'Volinor Defence and Technology Inc.',
      location: 'Turkey',
      start: '2024-05',
      end: '2024-09',
      period: 'May 2024 to Sep 2024',
      bullets: [
        'Documented 5+ software projects and supported requirements and testing for a 10-person team.',
      ],
      uses: [],
    },
  ] satisfies CvRole[] as CvRole[],

  /* Ordered by relevance to backend, cloud and AI roles, not by date. */
  projects: [
    {
      id: 'wattscale',
      name: 'wattscale, energy-aware Kubernetes autoscaler',
      context: 'Final year project',
      status: 'in-progress',
      /*
       * Checked against the project's own README (Desktop/wattscale,
       * 2026-11-18), not the CV line, which said "pod-level Kepler
       * measurements". On cloud VMs Kepler is a software estimate and pod
       * values are attributions, never measurements; and the agent is not
       * trained yet, so the method is stated as a plan, not as a result.
       * Private repo, so no link.
       */
      stack: 'Python, Stable-Baselines3 (PPO), Gymnasium, GKE, Kepler, Prometheus',
      bullets: [
        'Investigating how the choice of energy signal changes the scaling decisions and energy use of a PPO autoscaler (supervisor: Dr Hamed Hamzeh).',
        "Comparing a CPU-based analytical power model with Kepler's software estimates, against the CPU-based HPA baseline.",
        'Planned: train the agent in a custom Gymnasium cluster simulator, then test how the results transfer to a GKE testbed.',
      ],
      uses: ['python', 'kubernetes', 'rl', 'kepler'],
    },
    {
      id: 'berktan-dev',
      name: 'berktan.dev, self-hosted home server',
      status: 'live',
      stack: 'Docker, Ubuntu (WSL2), Caddy, Cloudflare Tunnel, pm2',
      bullets: [
        'Runs my portfolio and live demos behind Caddy and Cloudflare Tunnel, deployed by HMAC-verified GitHub webhooks.',
      ],
      uses: ['typescript', 'docker', 'linux', 'caddy', 'cloudflare', 'nextjs', 'git'],
      evidence: [
        { kind: 'case-study', href: '/work/berktan-dev', display: 'Case study' },
        {
          kind: 'repo',
          href: 'https://github.com/AkoSuminoe/berktan-dev',
          display: 'github.com/AkoSuminoe/berktan-dev',
        },
      ],
    },
    {
      id: 'vigil',
      name: 'Vigil, log triage agent',
      context: 'GDG London AI DevCamp Hackathon, Oct 2026',
      status: 'live',
      stack: 'Python, Google ADK',
      bullets: [
        'Solo-built AI agent that reads server logs, groups related errors and writes incident reports.',
      ],
      uses: ['python', 'adk'],
      evidence: [{ kind: 'live', href: 'https://vigil.berktan.dev', display: 'vigil.berktan.dev' }],
    },
    {
      id: 'whisper',
      name: 'Whisper Subtitle Generator',
      status: 'live',
      stack: 'Python, FastAPI, OpenAI Whisper',
      bullets: [
        'FastAPI service that generates subtitles from audio and video with OpenAI Whisper; live demo on my home server.',
      ],
      uses: ['python', 'fastapi', 'rest', 'whisper'],
      evidence: [
        { kind: 'case-study', href: '/work/whisper-subtitle-generator', display: 'Case study' },
        {
          kind: 'repo',
          href: 'https://github.com/AkoSuminoe/whisper-subtitle-generator',
          display: 'github.com/AkoSuminoe/whisper-subtitle-generator',
        },
      ],
    },
    {
      id: 'cs2',
      name: 'CS2 AWP Lego Server Creator',
      status: 'shipped',
      stack: 'Python, C#, CounterStrikeSharp',
      bullets: [
        'Setup tool for a dedicated CS2 server: automated configuration, GitHub Actions CI and 86% test coverage.',
      ],
      uses: ['python', 'csharp', 'git'],
      evidence: [
        { kind: 'case-study', href: '/work/cs2-server-creator', display: 'Case study' },
        {
          kind: 'repo',
          href: 'https://github.com/AkoSuminoe/Cs2_AwpLego_Server_Creator',
          display: 'github.com/AkoSuminoe/Cs2_AwpLego_Server_Creator',
        },
      ],
    },
    {
      id: 'radarwake',
      name: 'radarwake, presence-aware PC wake',
      status: 'built',
      stack: 'ESP32-S3, mmWave radar, electronics',
      bullets: [
        'ESP32-S3 and mmWave radar that detect when I am at my desk and wake my PC via an optocoupler on the power button.',
      ],
      uses: ['esp32'],
      evidence: [
        {
          kind: 'repo',
          href: 'https://github.com/AkoSuminoe/radarwake',
          display: 'github.com/AkoSuminoe/radarwake',
        },
      ],
    },
  ] satisfies CvProject[] as CvProject[],

  achievements: [
    '1st place (team), Cavendish Living Lab Sustainability Hackathon, Oct 2026; led the technical side.',
    'Westminster Working Cultures Tokyo, Sep 2026: company visits and alumni networking; WWC International badge.',
    'Work-Based Learning Project Certificate, University of Westminster (2025/26); awarded Aug 2026.',
  ],

  education: {
    id: 'education',
    degree: 'BEng Software Engineering',
    university: 'University of Westminster',
    location: 'London',
    period: '2024 to 2027',
    grade: 'Expected 2:1',
    lines: [
      'Relevant modules: Concurrent Programming, Formal Methods, Machine Learning, Database Systems, Algorithms.',
    ],
    /* The modules are the evidence: Database Systems for SQL, ML for ML. */
    uses: ['sql'],
  },

  interests: 'Guitar, live music, basketball, karting, fitness and technology projects.',
};

export const STATUS_LABEL: Record<CvStatus, string> = {
  now: 'Now',
  live: 'Live',
  'in-progress': 'In progress',
  shipped: 'Shipped',
  built: 'Built',
};

/** Every skill id some entry evidences. Skills outside it render as plain text. */
export function evidencedSkillIds(): Set<string> {
  const ids = new Set<string>();
  for (const entry of [...cv.experience, ...cv.projects, cv.education]) {
    for (const id of entry.uses) ids.add(id);
  }
  return ids;
}
