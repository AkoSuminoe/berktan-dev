/*
 * The opening film, started before React exists. It has to be: the page is
 * still hydrating while this plays, and waiting for that would mean a dark
 * screen first.
 *
 * It moves <html data-intro> through wait -> play -> ended, or to skip, and
 * globals.css does the rest. No attribute means no film: a second visit in the
 * same tab, reduced motion, data saver, a client-side navigation back home, or
 * no JavaScript. In all of those the still is simply there.
 *
 * Any press, key or scroll skips it. If the first frame has not arrived in
 * 1.2 seconds it is dropped, because nobody came here to wait for a video.
 */
function intro() {
  const root = document.documentElement;
  const frame = document.querySelector<HTMLElement>('.hero-frame');
  const video = document.querySelector<HTMLVideoElement>('.hero-video');
  if (!frame || !video) return;

  let seen = null;
  try {
    seen = sessionStorage.getItem('bs-intro');
  } catch {}
  const { connection } = navigator as { connection?: { saveData?: boolean; effectiveType?: string } };
  if (
    seen ||
    location.hash ||
    connection?.saveData ||
    /[23]g/.test(connection?.effectiveType ?? '') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;

  const wide = matchMedia('(min-width: 1024px)').matches;
  if (!wide) {
    // On a phone the laptop sits below the copy. The film starts over the
    // whole screen, because the burst has to go past its edges, and settles
    // into that place while the metal turns into the laptop.
    const box = frame.getBoundingClientRect();
    const fill = Math.max(1, innerWidth / box.width, innerHeight / box.height) * 1.01;
    frame.style.setProperty(
      '--intro-y',
      innerHeight / 2 - (box.top + box.height / 2) + 'px'
    );
    frame.style.setProperty('--intro-s', String(fill));
  }

  root.dataset.intro = 'wait';
  const skips = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
  const skip = () => finish('skip');
  const finish = (state: string) => {
    if (root.dataset.intro !== 'wait' && root.dataset.intro !== 'play') return;
    clearTimeout(timer);
    clearTimeout(end);
    root.dataset.intro = state;
    skips.forEach((name) => removeEventListener(name, skip));
    try {
      sessionStorage.setItem('bs-intro', '1');
    } catch {}
    dispatchEvent(new Event('intro:end'));
    // Let the crossfade finish, then give the decoder back.
    setTimeout(() => {
      video.removeAttribute('src');
      video.load();
    }, 900);
  };
  let end: ReturnType<typeof setTimeout> | undefined;
  let timer = setTimeout(skip, 1200);
  skips.forEach((name) => addEventListener(name, skip, { passive: true }));

  video.addEventListener('playing', () => {
    if (root.dataset.intro !== 'wait') return;
    clearTimeout(timer);
    root.dataset.intro = 'play';
    end = setTimeout(() => finish('ended'), 4350);
  });
  video.addEventListener('ended', () => finish('ended'));
  const load = (codec: string) => {
    video.src = `/3d/intro-${wide ? 'hero' : 'tall'}.${codec}.mp4`;
    // Refused outright, as on an iPhone in low power mode. Anything else that
    // goes wrong arrives as an error event.
    video.play().catch((e) => e.name === 'NotAllowedError' && skip());
  };
  video.addEventListener('error', () => {
    // Some browsers say they can play AV1 and then cannot. Once more, from the
    // top, with the codec everything plays.
    const state = root.dataset.intro;
    if (!/av1/.test(video.src) || (state !== 'wait' && state !== 'play')) return skip();
    clearTimeout(timer);
    clearTimeout(end);
    root.dataset.intro = 'wait';
    timer = setTimeout(skip, 1200);
    load('h264');
  });
  video.muted = true;
  // Not in Safari, nor any browser on an iPhone, which are Safari underneath:
  // it can take seconds to find out that it cannot decode AV1 after all, and
  // the screen is dark until then.
  const av1 =
    !/^Apple/.test(navigator.vendor) &&
    video.canPlayType('video/mp4; codecs="av01.0.08M.10"') === 'probably';
  load(av1 ? 'av1' : 'h264');
}

export const INTRO_SCRIPT = `(${intro.toString()})()`;
