import Image, { type StaticImageData } from 'next/image';
import * as stills from '@/lib/stills';
import AimTrace from './aimtrace/AimTrace';

/* One picture per case study, between the title and the story. Volinor's
   moves; the rest are stills, because their live version is somewhere else. */
const STILLS: Record<string, { src: StaticImageData; alt: string; look: string }> = {
  'berktan-dev': {
    src: stills.laptopOpen,
    alt: 'The laptop that serves this site, taken apart into its layers: screen, keyboard, cooling, board and base.',
    // The parts stack up in the middle of a wide picture; show the middle.
    look: 'mx-auto aspect-square max-w-xl object-cover object-[53%_50%]',
  },
  'whisper-subtitle-generator': {
    src: stills.whisper,
    alt: 'A sound wave running into the open laptop and coming out the other side as subtitle blocks.',
    look: '',
  },
  'cs2-server-creator': {
    src: stills.rack,
    alt: 'One large Enter key wired to a rack of servers.',
    look: '[mask-image:radial-gradient(closest-side,#000_70%,transparent)]',
  },
};

export default function StudyScene({ slug }: { slug: string }) {
  const still = STILLS[slug];
  if (slug !== 'volinor' && !still) return null;

  return (
    <div className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
      {still ? (
        <Image
          src={still.src}
          alt={still.alt}
          sizes="(min-width: 1152px) 1104px, 100vw"
          className={`h-auto w-full ${still.look}`}
        />
      ) : (
        <AimTrace />
      )}
    </div>
  );
}
