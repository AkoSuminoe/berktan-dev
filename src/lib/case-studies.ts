/*
 * Case study content.
 *
 * Deliberately import-free: scripts/generate-og.mjs imports this file directly
 * to render one social card per study, and Node's type stripping can only do
 * that while the module has no path aliases to resolve.
 *
 * Hard Rule 3 applies with full force here. Every line below traces to the CV,
 * to AI_MEMORY.md, or to code in a public repo. There are three studies and
 * not four because 5COSC021W-CWK2-Group-FENER is real but thin: a Django group
 * coursework project, with nothing verifiable to say beyond that. It stays in
 * the live GitHub feed until Berktan writes the part only he knows. A page
 * padded to look substantial is worse than no page.
 */

export type CaseStudy = {
  slug: string;
  /** Full name, used as the H1 and on cards. */
  name: string;
  /** Short form for the title tag, which the root template suffixes. */
  shortName: string;
  tagline: string;
  role: string;
  period: string;
  location?: string;
  /** Page meta description. Long tail, so it can afford to be specific. */
  description: string;
  /** GitHub repo name, so the live feed can skip what already has a page. */
  repo?: string;
  stack: string[];
  context: string[];
  approach?: string[];
  impact?: string[];
  /**
   * Override the default "What I did" / "What changed" headings. Used where
   * the two lists describe different periods, so a reader cannot attribute
   * one stint's figures to the other.
   */
  headings?: { approach?: string; impact?: string };
  links: { label: string; href: string }[];
};

export const caseStudies: CaseStudy[] = [
  {
    slug: 'volinor',
    name: 'Volinor Defence and Technology',
    shortName: 'Volinor',
    tagline:
      'Two stints at a defence technology firm: a summer on the scaffolding around the code, then back two years later to write the backend of its website.',
    /*
     * Both roles, newest first. Updated 2026-12-06 from the CV (v3), which
     * added the Jun 2026 internship; the 2024 role is unchanged below. The
     * internship ended in Dec 2026 (CV v4, 2026-12-20).
     */
    role: 'Full-Stack and Backend Developer Intern, previously Software Development Specialist',
    period: 'May 2024 - Sep 2024, Jun 2026 - Dec 2026',
    location: 'Turkey',
    description:
      'Case study: backend developer intern at Volinor Defence and Technology, writing around 90% of the Django backend for volinor.com, after a 2024 stint documenting and coordinating projects for a ten-person engineering team.',
    stack: [
      'Django',
      'Python',
      'Google OAuth',
      'Technical documentation',
      'Requirement analysis',
      'Jira',
    ],
    context: [
      'Volinor Defence and Technology is a defence technology firm in Turkey. I first spent a summer there in 2024 on the engineering side, alongside a ten-person team running five or more software projects at once.',
      'That first stint was less about shipping features than about the scaffolding around them: what gets written down, how tasks are tracked, and how a team that size stays aligned when several projects move in parallel.',
      'In June 2026 I came back as a full-stack intern, moved into a backend-focused role, and continued remotely. This time the work was the code itself: the backend of volinor.com.',
    ],
    headings: { approach: 'Backend intern, 2026', impact: 'Specialist, 2024' },
    /* The 2026 internship, verbatim from the CV (v3). */
    approach: [
      'Wrote around 90% of the backend for volinor.com in Django, first on-site and then remotely.',
      'Separated model, view and service classes, keeping logic like admin approval checks out of the views.',
      'Added Google OAuth login and email verification, with an admin-approved whitelist before access.',
      'Built the admin panel with product management, a pending-member queue and sign-up email alerts.',
    ],
    /*
     * Verbatim from Berktan's CV. AI_MEMORY.md section 3 is explicit that the
     * 20 / 15 / 30 figures are his and must not be softened or re-rounded, so
     * these four lines are reproduced exactly, not split or reworded into a
     * separate approach section.
     */
    impact: [
      'Prepared and compiled technical documentation for 5+ software projects, aligned to engineering standards and client requirements.',
      'Coordinated workflow tooling and task tracking for a 10-person engineering team, lifting task completion efficiency by 20%.',
      'Ran requirement analysis and initial testing for internal tools, adding a 15% productivity increase across teams.',
      'Designed standard reporting templates that cut meeting times by 30%.',
    ],
    links: [{ label: 'volinor.com', href: 'https://volinor.com' }],
  },
  {
    slug: 'berktan-dev',
    name: 'berktan.dev',
    shortName: 'berktan.dev',
    tagline:
      'This site. Built to survive a thirty second skim and to hold up when someone opens the source.',
    role: 'Design and engineering',
    period: '2026',
    description:
      'Case study: building berktan.dev with the Next.js App Router, React Server Components and Framer Motion, self-hosted behind a Cloudflare Tunnel.',
    repo: 'berktan-dev',
    stack: [
      'Next.js',
      'React',
      'TypeScript',
      'Tailwind CSS',
      'Framer Motion',
      'Cloudflare Tunnel',
    ],
    context: [
      'A portfolio has to do two jobs that pull in opposite directions. It has to be legible to a recruiter who gives it thirty seconds, and it has to survive an engineer opening the source and looking at how it was actually built.',
      'The constraint I set was that every visual decision had to have a reason I could write down, and every performance shortcut had to be one I could defend rather than one I got away with.',
    ],
    approach: [
      'Next.js App Router with React Server Components by default. Every animated piece is an isolated client leaf, which keeps the interactive surface small and leaves most of the page as plain server-rendered markup.',
      'Scroll and pointer input never passes through React state per frame. Motion values drive transforms directly, and the 3D scenes read them inside their own render loop.',
      'The opening is a short film rendered in Blender rather than live 3D. It plays while the page hydrates, which is exactly the moment the main thread cannot afford animation, and its last frame is the picture the hero already had.',
      'Every live scene starts as a still image and only becomes 3D when it is close to the screen, on a machine that can draw it and for someone who has not asked for less motion. The models are built by scripts in the repository.',
      'External data is sanitised where it enters the app rather than where it is rendered. GitHub repository URLs and Spotify album art both pass through one URL guard in the fetch layer, because a repo homepage is free text its owner controls.',
      'The project feed is fetched on the server from the GitHub API and revalidated hourly, so the page stays static while the content stays current.',
    ],
    impact: [
      'Colour tokens, easing curves, duration bands and spring constants are written down rather than improvised, so a change six months from now has something to be consistent with.',
      'Self-hosted on a home server behind a Cloudflare Tunnel, which turned the dependency tree into a real attack surface rather than a formality and forced the security posture to be deliberate.',
    ],
    links: [
      {
        label: 'Source on GitHub',
        href: 'https://github.com/AkoSuminoe/berktan-dev',
      },
    ],
  },
  {
    slug: 'whisper-subtitle-generator',
    name: 'Whisper Subtitle Generator',
    shortName: 'Subtitle generator',
    tagline:
      'A speech-to-subtitle service running on one GPU in a flat, with the limits that fact forces on it.',
    role: 'Solo project',
    period: '2026',
    description:
      'Case study: a Whisper large-v3 subtitle service with a FastAPI queue, captcha, and hard global budgets, self-hosted on a single consumer GPU and exposed through a Cloudflare Tunnel.',
    repo: 'whisper-subtitle-generator',
    stack: [
      'Python',
      'FastAPI',
      'Whisper',
      'PyTorch',
      'Next.js',
      'Cloudflare Turnstile',
    ],
    context: [
      'Whisper transcribes well and formats badly. Raw output arrives as cues broken in the wrong places, at a pace nobody can read, with every proper noun spelled the way it sounded.',
      'The harder problem was not the model, it was exposing it. A public demo backed by one consumer GPU on a domestic connection is a machine a stranger can occupy, so the interesting design work is all in what the service refuses to do.',
    ],
    approach: [
      'A FastAPI service that accepts an upload, queues it, and reports position and progress back, so a wait is something a visitor can see rather than a spinner they have to trust.',
      'Post-processing merges and splits cues to a readable pace, and a terms file corrects the proper nouns the model reliably mishears.',
      'Limits are layered rather than singular: per-request size and duration caps, per-client hourly and daily rates, then global ceilings on queue depth, jobs, transcribed minutes and disk. The global ones persist across restarts, because a limit a process can forget by crashing is not a limit.',
      'Cloudflare Turnstile in front of the upload, verified server side, so the cheap checks reject abuse before anything touches the GPU.',
      'The tunnel routes /api to the Python service and everything else to the Next site under one hostname, which makes the browser same-origin with the API and removes CORS from the design entirely.',
    ],
    impact: [
      'The demo is live rather than a screenshot, which is a different kind of claim to make on a portfolio.',
      'Uploads and generated subtitles are deleted when a job expires, and nothing leaves the machine it was transcribed on.',
    ],
    links: [
      { label: 'Try it live', href: 'https://whisper.berktan.dev' },
      {
        label: 'Source on GitHub',
        href: 'https://github.com/AkoSuminoe/whisper-subtitle-generator',
      },
    ],
  },
  {
    slug: 'cs2-server-creator',
    name: 'CS2 Server Creator',
    shortName: 'CS2 Server Creator',
    tagline:
      'A Python command line tool that turns a Counter-Strike 2 server setup into one repeatable command.',
    role: 'Solo project',
    period: '2025',
    description:
      'Case study: a layered Python CLI for automating Counter-Strike 2 game server setup, built with httpx, tenacity, rich and pytest, with GitHub Actions running the suite.',
    repo: 'Cs2_AwpLego_Server_Creator',
    stack: ['Python', 'httpx', 'tenacity', 'rich', 'pytest', 'GitHub Actions'],
    context: [
      'Standing up a Counter-Strike 2 game server is the same sequence of steps every time, and every repetition is another chance to get one flag wrong. It is exactly the kind of task that should be code.',
    ],
    approach: [
      'Split into cli, core and models layers, so the command line interface and the logic underneath it can be tested independently of each other.',
      'Network calls go through httpx, with tenacity wrapping the retry behaviour for the steps that fail intermittently.',
      'rich handles the terminal output, so progress and failures stay readable while a long setup runs.',
      'pytest covers the core and GitHub Actions runs the suite on every push.',
    ],
    impact: [
      'The setup is a single command instead of a checklist somebody has to remember.',
      'The tests and the CI are the part that matters most. A personal project still has to prove it works before it ships, and keeping that habit on something nobody asked for is the point.',
    ],
    links: [
      {
        label: 'Source on GitHub',
        href: 'https://github.com/AkoSuminoe/Cs2_AwpLego_Server_Creator',
      },
    ],
  },
];

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return caseStudies.find((study) => study.slug === slug);
}

/** Repo names that already have a case study page, for the live GitHub feed. */
export const caseStudyRepos: string[] = caseStudies
  .map((study) => study.repo)
  .filter((repo): repo is string => Boolean(repo));
