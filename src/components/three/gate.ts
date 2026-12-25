'use client';

import { useEffect, useState } from 'react';

let webgl: boolean | null = null;

function hasWebGL() {
  if (webgl !== null) return webgl;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    webgl = Boolean(gl);
    // Browsers cap live contexts, so hand the probe back at once.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

/*
 * Whether this visitor gets a live scene. False on the server and on first
 * render, so the still picture is always what paints first; every scene has to
 * make sense as that picture alone.
 */
export function useCanRender3d(media = '(min-width: 1024px)') {
  const [can, setCan] = useState(false);

  useEffect(() => {
    const size = window.matchMedia(media);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const saver = (navigator as { connection?: { saveData?: boolean } })
      .connection?.saveData;
    const check = () =>
      setCan(size.matches && !reduce.matches && !saver && hasWebGL());
    check();
    size.addEventListener('change', check);
    reduce.addEventListener('change', check);
    return () => {
      size.removeEventListener('change', check);
      reduce.removeEventListener('change', check);
    };
  }, [media]);

  return can;
}
