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
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (
    seen ||
    location.hash ||
    connection?.saveData ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;

  const wide = matchMedia('(min-width: 1024px)').matches;
  if (!wide) {
    // On a phone the laptop sits below the copy, so the film starts centred
    // and as wide as the screen, because the name in it has to fit, and
    // settles into that place as the camera pulls back.
    const box = frame.getBoundingClientRect();
    const fill = Math.min(innerWidth / box.width, innerHeight / (box.height * 0.42));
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
  const timer = setTimeout(skip, 1200);
  skips.forEach((name) => addEventListener(name, skip, { passive: true }));

  video.addEventListener('playing', () => {
    if (root.dataset.intro !== 'wait') return;
    clearTimeout(timer);
    root.dataset.intro = 'play';
    setTimeout(() => finish('ended'), 3400);
  });
  video.addEventListener('ended', () => finish('ended'));
  video.addEventListener('error', skip);
  video.muted = true;
  const av1 = video.canPlayType('video/mp4; codecs="av01.0.08M.10"');
  video.src = `/3d/intro-${wide ? 'hero' : 'tall'}.${av1 === 'probably' ? 'av1' : 'h264'}.mp4`;
  video.play().catch(skip);
}

export const INTRO_SCRIPT = `(${intro.toString()})()`;
