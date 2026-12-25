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
    clearTimeout(stall);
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

  // A connection that cannot keep up gets the page, not a film that stutters:
  // it may stand still for 300ms in all.
  let stall: ReturnType<typeof setTimeout> | undefined;
  let patience = 300;
  let since = 0;
  video.addEventListener('waiting', () => {
    if (root.dataset.intro !== 'play') return;
    clearTimeout(stall);
    since = performance.now();
    stall = setTimeout(skip, patience);
  });
  video.addEventListener('playing', () => {
    clearTimeout(stall);
    if (since) patience = Math.max(0, patience - (performance.now() - since));
    since = 0;
    if (root.dataset.intro !== 'wait') return;
    clearTimeout(timer);
    root.dataset.intro = 'play';
    end = setTimeout(() => finish('ended'), 7100);
  });
  video.addEventListener('ended', () => finish('ended'));
  const load = (codec: string) => {
    if (root.dataset.intro !== 'wait') return;
    video.src = `/3d/dive-${wide ? 'hero' : 'tall'}.${codec}.mp4`;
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
  // AV1 is the sharper file, at 1440p sixty times a second. That is work for a
  // chip, so it goes only to machines that have one for it; H.264 plays
  // everywhere. Not in Safari, nor any browser on an iPhone, which are Safari
  // underneath: it can take seconds to find out that it cannot decode AV1
  // after all, and the screen is dark until then.
  const old = () => load('h264');
  // (connection.downlink is no help here: on a first visit it is a guess, and
  // says 1.7 Mbps on a line a hundred times that.)
  if (/^Apple/.test(navigator.vendor) || !navigator.mediaCapabilities) return old();
  navigator.mediaCapabilities
    .decodingInfo({
      type: 'file',
      video: {
        contentType: 'video/mp4; codecs="av01.0.12M.10"',
        width: wide ? 2560 : 1080,
        height: wide ? 1440 : 1920,
        bitrate: 9e6,
        framerate: 60,
      },
    })
    .then((can) => (can.smooth && can.powerEfficient ? load('av1') : old()), old);
}

export const INTRO_SCRIPT = `(${intro.toString()})()`;
