/*
 * A small drawing per case study for the Work menu. Line art in the site's
 * two tones rather than the social cards, whose text is unreadable at 96px.
 * An unknown slug falls back to a plain plate, so adding a study never breaks
 * the menu.
 */
const GLYPHS: Record<string, React.ReactNode> = {
  /* A paper target and the movement that led to the mark. */
  volinor: (
    <>
      <circle cx="54" cy="30" r="21" />
      <circle cx="54" cy="30" r="13" />
      <circle cx="54" cy="30" r="5" />
      <path d="M14 47c10-2 9-17 19-15s5 12 13 8 1-13 11-12" className="stroke-glow" />
      <circle cx="57" cy="28" r="2" className="fill-glow stroke-none" />
    </>
  ),
  /* The laptop that serves the page. */
  'berktan-dev': (
    <>
      <rect x="28" y="13" width="40" height="27" rx="2.5" />
      <path d="M21 46h54" />
      <path d="M35 22h14M35 28h22" className="stroke-glow" />
    </>
  ),
  /* A waveform on the left becoming subtitle lines on the right. */
  'whisper-subtitle-generator': (
    <>
      <path d="M18 27v6M24 21v18M30 15v30M36 23v14M42 27v6" />
      <path d="M53 24h26M53 31h18M53 38h23" className="stroke-glow" />
    </>
  ),
  /* A terminal prompt. */
  'cs2-server-creator': (
    <>
      <rect x="23" y="12" width="50" height="36" rx="3.5" />
      <path d="M31 24l6 5-6 5" className="stroke-glow" />
      <path d="M43 35h13" />
    </>
  ),
};

export default function StudyGlyph({ slug }: { slug: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 60"
      fill="none"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[60px] w-24 shrink-0 rounded-xl bg-white/[0.035] stroke-white/40 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),inset_0_0_0_1px_rgba(255,255,255,0.04)]"
    >
      {GLYPHS[slug]}
    </svg>
  );
}
