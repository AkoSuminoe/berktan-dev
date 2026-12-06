/*
 * The CV, as data.
 *
 * Transcribed from `Desktop/IS BASVURU SEYSI/Yasin_Berktan_Solmaz_CV_v3.docx`
 * (2026-12-06), which is the authority for everything here. The PDF served
 * from `public/cv/` is the PDF exported from that same file, so the page and
 * the download cannot say different things. If the DOCX changes, replace the
 * PDF and update this file in the same pass.
 *
 * Transcription conventions: "to" for ranges and "and" for "&", because the
 * site copy carries no en dashes (Hard Rule 5); the company is written
 * "Volinor" rather than the CV's dotted-capital "VOLİNOR", matching every
 * other mention on the site.
 *
 * `site-config.ts` was brought in line with this CV on 2026-12-06 (the
 * freelance entry is gone), but it stays a separate file: the home page
 * summarises, this page transcribes.
 *
 * The mobile number on the DOCX is deliberately absent. It is in the PDF, which
 * someone chooses to download; rendering it into a public, crawlable page hands
 * it to every scraper that passes, and that cannot be undone. The business card
 * the QR code is printed on already carries it.
 */

export type CvLink = {
  label: string;
  href: string;
  /** Shown instead of the href. Keeps "github.com/AkoSuminoe" out of the UI. */
  display?: string;
};

export type CvSkillGroup = { label: string; items: string[] };

export type CvRole = {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  /** Renders the live dot, the same signal the availability pill uses. */
  current?: boolean;
  /** May be empty: the CV lists some roles on a single line. */
  bullets: string[];
};

export type CvProject = {
  id: string;
  name: string;
  /** Where it came from, e.g. the final year project or a hackathon. */
  context?: string;
  stack: string;
  bullets: string[];
  link?: { href: string; display: string };
};

export const cv = {
  name: 'Yasin Berktan Solmaz',
  /** One line under the name. Not a summary, a label. */
  headline: 'Final year BEng Software Engineering, University of Westminster',
  location: 'London, UK',
  /*
   * The address printed on the CV itself, so the page and the downloaded PDF
   * agree. The site's own funnel is hi@berktan.dev; if that becomes the one
   * address, change it in the DOCX first and then here.
   */
  email: 'yasinberktansolmaz@outlook.com',
  links: [
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/yasinberktansolmaz/',
      display: 'in/yasinberktansolmaz',
    },
    {
      label: 'GitHub',
      href: 'https://github.com/AkoSuminoe',
      display: 'AkoSuminoe',
    },
  ] satisfies CvLink[],

  /** Root-relative. The file is committed, so this can never 404. */
  pdfPath: '/cv/yasin-berktan-solmaz-cv.pdf',
  pdfMeta: 'PDF, one page, 65 KB',
  /** Shown as the "as of" line, so an old print is obvious. */
  updated: 'December 2026',
  /** The same date, machine readable, for the sitemap's lastmod. */
  updatedIso: '2026-12-06',

  summary:
    'Final year Software Engineering student focused on backend and cloud infrastructure, building an energy-aware reinforcement learning autoscaler on Kubernetes (GKE) for my final year project.',

  skills: [
    {
      label: 'Languages',
      items: ['Python', 'Java', 'SQL', 'JavaScript and TypeScript', 'C#', 'Dart'],
    },
    {
      label: 'Backend and infrastructure',
      items: [
        'Django and DRF',
        'FastAPI',
        'REST APIs',
        'OAuth',
        'Docker',
        'Kubernetes (GKE)',
        'Linux',
        'Cloudflare Tunnel',
        'Git',
      ],
    },
    {
      label: 'ML and other',
      items: [
        'Reinforcement learning (PPO, Gymnasium)',
        'Kepler',
        'Next.js',
        'Flutter',
        'ESP32',
      ],
    },
  ] satisfies CvSkillGroup[],

  experience: [
    {
      id: 'westminster-research',
      role: 'Student Researcher (Hydroponics Prototype)',
      company: 'University of Westminster',
      location: 'London',
      period: 'Nov 2026 to present',
      current: true,
      bullets: [
        'Paid part-time role after our hackathon win: building our hydroponic design into a working prototype, from pump wiring to control software.',
      ],
    },
    {
      id: 'volinor-backend',
      role: 'Full-Stack and Backend Developer Intern',
      company: 'Volinor Defence and Technology Inc.',
      location: 'Turkey',
      period: 'Jun 2026 to present',
      current: true,
      bullets: [
        'Wrote around 90% of the backend for volinor.com in Django, first on-site and then remotely.',
        'Separated model, view and service classes, keeping logic like admin approval checks out of the views.',
        'Added Google OAuth login and email verification, with an admin-approved whitelist before access.',
        'Built the admin panel with product management, a pending-member queue and sign-up email alerts.',
      ],
    },
    {
      id: 'volinor-spec',
      role: 'Software Development Specialist',
      company: 'Volinor Defence and Technology Inc.',
      location: 'Turkey',
      period: 'May 2024 to Sep 2024',
      bullets: [
        'Documented 5+ software projects and supported requirements and testing for a 10-person team.',
      ],
    },
    {
      id: 'waitrose',
      role: 'Customer Assistant',
      company: 'Waitrose and Partners',
      location: 'London',
      period: 'Mar 2025 to Jun 2025',
      bullets: [],
    },
  ] satisfies CvRole[],

  projects: [
    {
      id: 'wattscale',
      name: 'wattscale, energy-aware Kubernetes autoscaler',
      context: 'Final year project',
      /*
       * Checked against the project's own README (Desktop/wattscale,
       * 2026-11-18) rather than copied from the CV line, which said
       * "pod-level Kepler measurements". The README is explicit that Kepler on
       * cloud VMs is a software estimate and pod values are attributions, never
       * measurements, and that the agent is not trained yet, so the approach is
       * stated as an approach, not as a result.
       */
      stack: 'Python, Gymnasium, Stable-Baselines3 (PPO), Kubernetes (GKE), Kepler, Prometheus',
      bullets: [
        'Investigating how the choice of energy signal changes the scaling decisions and energy use of a PPO autoscaler on Kubernetes (supervisor: Dr Hamed Hamzeh).',
        "Comparing a CPU-based analytical power model with Kepler's software-based estimate, against the CPU-based Horizontal Pod Autoscaler as the baseline.",
        'Approach: train and validate the agent in a Gymnasium simulator, then measure how well the results transfer to a GKE testbed.',
      ],
    },
    {
      id: 'berktan-dev',
      name: 'berktan.dev, self-hosted home server',
      stack: 'Docker, Ubuntu (WSL2), Caddy, Cloudflare Tunnel, pm2',
      bullets: [
        'Runs my portfolio and live demos behind Caddy and Cloudflare Tunnel, with GitHub webhook auto-deploys.',
      ],
      link: {
        href: 'https://github.com/AkoSuminoe/berktan-dev',
        display: 'github.com/AkoSuminoe/berktan-dev',
      },
    },
    {
      id: 'vigil',
      name: 'Vigil, log triage agent',
      context: 'GDG London AI DevCamp Hackathon, Oct 2026',
      stack: 'Google ADK, Python',
      bullets: [
        'Solo-built AI agent that reads server logs, groups related errors and writes incident reports.',
      ],
      link: { href: 'https://vigil.berktan.dev', display: 'vigil.berktan.dev' },
    },
    {
      id: 'radarwake',
      name: 'radarwake, presence-aware PC wake',
      stack: 'ESP32-S3, mmWave radar, electronics',
      bullets: [
        "ESP32-S3 + mmWave radar that detects when I'm at my desk and wakes my PC via an optocoupler on the power button.",
      ],
      link: {
        href: 'https://github.com/AkoSuminoe/radarwake',
        display: 'github.com/AkoSuminoe/radarwake',
      },
    },
    {
      id: 'whisper',
      name: 'Whisper Subtitle Generator',
      stack: 'Python, FastAPI, OpenAI Whisper',
      bullets: [
        'Generates subtitles from audio and video; deployed as a live demo on my home server.',
      ],
      link: {
        href: 'https://github.com/AkoSuminoe/whisper-subtitle-generator',
        display: 'github.com/AkoSuminoe/whisper-subtitle-generator',
      },
    },
    {
      id: 'cs2',
      name: 'CS2 AWP Lego Server Creator',
      stack: 'Python, C#, CounterStrikeSharp',
      bullets: [
        'Setup tool for a dedicated CS2 server with automated configuration and 86% test coverage.',
      ],
      link: {
        href: 'https://github.com/AkoSuminoe/Cs2_AwpLego_Server_Creator',
        display: 'github.com/AkoSuminoe/Cs2_AwpLego_Server_Creator',
      },
    },
  ] satisfies CvProject[],

  achievements: [
    '1st Place (team), Cavendish Living Lab Sustainability Hackathon, Oct 2026; led the technical side.',
    'Westminster Working Cultures Tokyo, Sep 2026: company visits and alumni networking; WWC International badge.',
    'WBL Live Project (CSE) Certificate, Aug 2026.',
  ],

  education: {
    degree: 'BEng Software Engineering',
    university: 'University of Westminster',
    period: '2024 to 2027',
    grade: 'Expected: 2:1',
    lines: [
      'Relevant modules: Concurrent Programming, Formal Methods, Machine Learning, Database Systems, Algorithms.',
    ],
  },

  interests: 'Guitar, live music, basketball, karting, fitness and technology projects.',
};
