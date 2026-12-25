/*
 * Turns raw Blender output into what the site serves, in public/3d.
 *
 *   python scripts/blender/textures.py  .blender/tex
 *   blender -b -P scripts/blender/laptop.py -- .blender/tex .blender final
 *   blender -b -P scripts/blender/laptop.py -- .blender/tex .blender intro:hero:0:423
 *   blender -b -P scripts/blender/laptop.py -- .blender/tex .blender intro:tall:0:423
 *   python scripts/blender/glow.py .blender hero|tall
 *   blender -b -P scripts/blender/room.py -- .blender/tex .blender final
 *   python scripts/blender/lightmap.py .blender
 *   blender -b -P scripts/blender/pc.py -- .blender/tex .blender final
 *   blender -b -P scripts/blender/lab.py -- .blender/tex .blender crt|rack
 *   blender -b -P scripts/blender/aim.py -- .blender/tex .blender final
 *   node scripts/blender/pack.mjs .blender [film|stills|models]
 *
 * Needs ffmpeg on PATH. The GLB optimiser runs through npx rather than being a
 * dependency, because its tree brings advisories the site does not need.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [raw, only] = process.argv.slice(2);
const out = path.resolve(import.meta.dirname, '../../public/3d');
const size = (file) => `${path.basename(file)} ${Math.round(statSync(file).size / 1024)} KB`;

if (!only || only === 'stills') {
  for (const file of readdirSync(raw).filter((f) => /^(laptop|room|pc|lab|aimtrace|whisper)-[\w-]+\.png$/.test(f))) {
    const to = path.join(out, file.replace('.png', '.webp'));
    const tall = file.includes('tall');
    await sharp(path.join(raw, file))
      .resize({ width: tall ? 900 : 1920, withoutEnlargement: true })
      .webp({ quality: 82, alphaQuality: 90, effort: 6 })
      .toFile(to);
    console.log(size(to));
  }
}

if (!only || only === 'film') {
  for (const name of ['hero', 'tall']) {
    // Already on the page colour, so the film starts from the page itself.
    const frames = path.join(raw, `intro-${name}-lit`);
    if (!existsSync(frames)) continue;
    const input = ['-y', '-v', 'error', '-framerate', '60', '-i', path.join(frames, '%04d.png')];
    // Thousands of droplets are the most a codec can be asked for, so a touch
    // of smoothing goes first. The opening second is nearly all dark, which is
    // what lets it start before the rest has arrived.
    // Variance boost is for the soft, fast wiring, which came out in squares.
    const filter = (w, h) => `scale=${w}:${h}:flags=lanczos:out_color_matrix=bt709:out_range=tv,hqdn3d=1:1:2:2,format=`;
    const tags = ['-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-colorspace', 'bt709', '-an', '-movflags', '+faststart'];
    const tall = name === 'tall';
    for (const [codec, size2, pix, args] of [
      ['h264', tall ? [1080, 1920] : [1920, 1080], 'yuv420p', ['-c:v', 'libx264', '-preset', 'slow', '-crf', tall ? '30' : '27', '-maxrate', tall ? '7M' : '10M', '-bufsize', '10M', '-aq-mode', '3', '-profile:v', 'high']],
      ['av1', tall ? [1080, 1920] : [2560, 1440], 'yuv420p10le', ['-c:v', 'libsvtav1', '-preset', '4', '-crf', tall ? '56' : '54', '-svtav1-params', 'tune=0:enable-variance-boost=1:variance-boost-strength=3']],
    ]) {
      const to = path.join(out, `dive-${name}.${codec}.mp4`);
      execFileSync('ffmpeg', [...input, '-vf', filter(...size2) + pix, ...tags, ...args, to], { stdio: ['ignore', 'ignore', 'ignore'] });
      console.log(size(to));
    }
  }
}

if (!only || only === 'models') {
  for (const file of readdirSync(raw).filter((f) => f.endsWith('.glb'))) {
    const to = path.join(out, file);
    // Names and hierarchy stay: the scenes look their parts up by name.
    // The laptop has the most small parts and no second set of UVs to protect,
    // so it alone is thinned: by under a thousandth of its size.
    const thin = file === 'laptop.glb';
    execFileSync('npx', ['--yes', '@gltf-transform/cli@4.5.1', 'optimize', `"${path.join(raw, file)}"`, `"${to}"`,
      '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '2048', '--flatten', 'false',
      '--join', 'false', '--instance', 'false', '--palette', 'false', '--prune-solid-textures', 'false',
      '--prune-attributes', String(thin), ...(thin ? ['--simplify', 'true', '--simplify-ratio', '0', '--simplify-error', '0.0008'] : ['--simplify', 'false'])],
      { shell: true, stdio: ['ignore', 'ignore', 'inherit'] });
    console.log(size(to));
  }
}
