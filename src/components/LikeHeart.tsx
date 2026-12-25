'use client';

import { useEffect, useId, useState } from 'react';

const HEART =
  'M24 41.5C10.6 31.6 4 24.6 4 16.2 4 9.6 9 5 14.8 5c3.7 0 7.1 1.9 9.2 5.1C26.1 6.9 29.5 5 33.2 5 39 5 44 9.6 44 16.2c0 8.4-6.6 15.4-20 25.3Z';

/*
 * A heart that fills like a glass. Kept in this browser and nowhere else:
 * there is no counter to feed, so it does not pretend there is one.
 */
export default function LikeHeart({ slug }: { slug: string }) {
  const id = useId();
  const key = `liked:${slug}`;
  const [liked, setLiked] = useState(false);
  /* Set by a press, so a heart remembered from last time is simply full. */
  const [poured, setPoured] = useState(false);

  useEffect(() => {
    try {
      setLiked(localStorage.getItem(key) === '1');
    } catch {
      // Storage can be blocked. It then lasts as long as the page does.
    }
  }, [key]);

  const toggle = () => {
    const next = !liked;
    setPoured(true);
    setLiked(next);
    try {
      if (next) localStorage.setItem(key, '1');
      else localStorage.removeItem(key);
    } catch {}
  };

  return (
    <div className="flex items-center gap-5">
      <button
        type="button"
        aria-pressed={liked}
        aria-label="I liked this case study"
        onClick={toggle}
        data-liked={liked}
        data-poured={poured}
        className="heart rounded-full p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
      >
        <svg viewBox="0 0 48 46" className="h-11 w-12" aria-hidden>
          <clipPath id={id}>
            <path d={HEART} />
          </clipPath>
          <path d={HEART} fill="rgba(255,255,255,0.05)" />
          <g clipPath={`url(#${id})`}>
            <g className="heart-level">
              {/* Two crests longer than the heart, so sliding by one is
                  seamless. */}
              <path
                className="heart-wave"
                d="M-48 0q12-6 24 0t24 0 24 0 24 0 24 0 24 0V60H-48Z"
                fill="#828fff"
              />
            </g>
          </g>
          <path d={HEART} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.25" />
        </svg>
      </button>
      <div>
        <p className="text-sm font-medium text-ink">
          {liked ? 'Glad you liked it.' : 'Liked this one?'}
        </p>
        <p className="mt-1 text-sm text-ink-dim">
          No counter, no tracking. Only your browser remembers.
        </p>
      </div>
    </div>
  );
}
