/*
 * Generates public/cv/yasin-berktan-solmaz-cv.pdf from src/lib/cv.ts.
 *
 *   npm run cv:pdf
 *
 * Why generated rather than exported from Word: the page and the PDF are two
 * renderings of one CV, and while they came from two files they drifted (the
 * v3 PDF still said "Kepler measurements" and listed an internship that had
 * ended as current). Now both read src/lib/cv.ts.
 *
 * Why a script and not a build step: it needs a Chromium binary, which the
 * production host does not have and should not need. Same pattern as
 * `npm run og`: run it when the CV changes and commit the output.
 *
 * ATS decisions, each deliberate:
 * - One column, one linear text stream. No tables, no side labels, no text
 *   boxes; section headings sit on their own line above their content.
 * - Inter is embedded (OFL, scripts/cv-pdf/) but with ligatures, contextual
 *   alternates and ss03 OFF. The site's ss03 "g" is an alternate glyph, and
 *   some extractors map alternates to nothing, which would delete every "g".
 * - Links are printed as visible text, because many parsers drop link
 *   annotations and keep only what is drawn.
 * - Skills use the comma-separated `pdf` spellings (Django, Django REST
 *   Framework) so exact-token matchers find each term.
 * - No phone number: this file is public and indexed (see cv.ts).
 *
 * Private copy for applications, with the phone number, from the same source:
 *
 *   CV_PHONE="+44 ..." npm run cv:pdf -- --private --out="C:/somewhere/cv.pdf"
 *
 * It refuses to write inside this repository, so the phone-bearing file can
 * never be committed or served by accident.
 *
 * A picture of the page for the paper on /cv, without touching the PDF:
 *
 *   npm run cv:pdf -- --sheet
 *
 * It writes src/lib/cv-sheet.webp and src/lib/cv-sheet.json, which says how far
 * down the page each entry sits, so the paper can mark the one being read.
 *
 * Node 24 strips the types from cv.ts on import; cv.ts is import-free for this.
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, isAbsolute, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHEET = process.argv.includes('--sheet');
const PRIVATE = process.argv.includes('--private');
const outArg = process.argv.find((a) => a.startsWith('--out='))?.slice('--out='.length);
const PHONE = PRIVATE ? process.env.CV_PHONE?.trim() : undefined;
if (SHEET && PRIVATE) throw new Error('--sheet is for the public page only.');
if (PRIVATE) {
  if (!PHONE) throw new Error('--private needs CV_PHONE in the environment.');
  if (!outArg) throw new Error('--private needs --out=<path outside this repository>.');
  // Compare real paths (junctions and symlinks resolved), and require a real
  // parent segment: a name like "..cv.pdf" starts with ".." but is inside.
  const real = (p) => (existsSync(p) ? realpathSync.native(p) : p);
  const outDir = real(dirname(resolve(outArg)));
  const rel = relative(real(ROOT), outDir);
  const outside = rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel);
  if (!outside) {
    throw new Error('Refusing to write the phone-bearing CV inside the repository.');
  }
}
const OUT = PRIVATE ? resolve(outArg) : join(ROOT, 'public', 'cv', 'yasin-berktan-solmaz-cv.pdf');
const META = join(ROOT, 'src', 'lib', 'cv-pdf.json');
/*
 * Static instances, not the variable font: Chrome's PDF backend embeds a
 * variable font as Type 3 glyph procedures, which some ATS parsers cannot read
 * and which tripled the file size. Static TrueType embeds as a normal subset.
 */
const FONTS = [
  [400, 'Inter-Regular.ttf'],
  [500, 'Inter-Medium.ttf'],
  [600, 'Inter-SemiBold.ttf'],
].map(([weight, file]) => [weight, join(ROOT, 'scripts', 'cv-pdf', file)]);

const { cv, STATUS_LABEL } = await import(pathToFileURL(join(ROOT, 'src', 'lib', 'cv.ts')).href);

const SITE = 'https://berktan.dev';
/* Only the two states a reader must not miss get a word; finished work speaks for itself. */
const SHOWN_STATUS = new Set(['live', 'in-progress']);

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const absolute = (href) => (href.startsWith('/') ? SITE + href : href);
const bare = (href) => absolute(href).replace(/^https?:\/\//, '').replace(/\/$/, '');

/*
 * One printed address per entry, set inline after its last bullet so it costs
 * no line of its own. The case study wins when there is one, because it links
 * onward to the repo and the live site; on paper "Case study" alone points
 * nowhere, so the full address is printed.
 */
function evidenceInline(evidence) {
  if (!evidence?.length) return '';
  const e = evidence.find((x) => x.kind === 'case-study') ?? evidence[0];
  return ` <a class="link" href="${esc(absolute(e.href))}">${esc(bare(e.href))}</a>`;
}

const bullets = (lines, tail = '') =>
  lines.length
    ? `<ul>${lines.map((l, i) => `<li>${esc(l)}${i === lines.length - 1 ? tail : ''}</li>`).join('')}</ul>`
    : '';

/*
 * One line on paper. Focus and location are already in the headline and the
 * contact line; the two screening answers that are not go here.
 */
const [graduating, , , rightToWork] = cv.brief;
const brief = [
  cv.location,
  `${graduating.label} ${graduating.value.toLowerCase()} (${graduating.detail})`,
  `${rightToWork.value} (${rightToWork.detail[0].toLowerCase()}${rightToWork.detail.slice(1)})`,
].join('<span class="sep"> | </span>');

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<title>${esc(cv.name)} CV</title>
<meta name="author" content="${esc(cv.name)}">
<meta name="description" content="CV of ${esc(cv.name)}, ${esc(cv.headline)}">
<style>
${FONTS.map(
  ([weight, file]) =>
    `  @font-face { font-family: 'Inter'; font-weight: ${weight}; src: url('${pathToFileURL(file).href}') format('truetype'); }`,
).join('\n')}
  @page { size: A4; margin: 10mm 14mm 9mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html {
    font-family: 'Inter', sans-serif;
    /* ATS: no ligatures, no alternates. See the header comment. */
    font-feature-settings: 'liga' 0, 'calt' 0, 'kern' 1;
    font-variant-ligatures: none;
    /* 8.6pt Inter sets about as large as 10pt of a serif: its x-height is tall. */
    font-size: 8.6pt;
    line-height: 1.3;
    color: #3f3f46;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  a { color: inherit; text-decoration: none; }
  /* The one accent: the site's glow-deep, as a datum rule above the name. */
  header { border-top: 1.6pt solid #5e6ad2; padding-top: 3.6mm; }
  h1 { font-size: 19pt; line-height: 1.05; font-weight: 600; letter-spacing: -0.022em; color: #111114; }
  .contact { margin-top: 1.8mm; color: #52525b; }
  .brief { margin-top: 1mm; color: #52525b; }
  .contact a { color: #3a46b8; }
  .sep { color: #a1a1aa; }
  section { margin-top: 2.7mm; }
  h2 {
    font-size: 7.4pt; font-weight: 600; letter-spacing: 0.09em; text-transform: uppercase;
    color: #111114; padding-bottom: 0.9mm; border-bottom: 0.5pt solid #d4d4d8; margin-bottom: 1.6mm;
  }
  .entry { margin-top: 1.6mm; break-inside: avoid; }
  .interests { margin-top: 0.8mm; }
  .entry:first-of-type { margin-top: 0; }
  .row { display: flex; justify-content: space-between; gap: 4mm; align-items: baseline; }
  h3 { font-size: 9.3pt; font-weight: 600; color: #111114; letter-spacing: -0.005em; }
  h3 .org { font-weight: 400; color: #3f3f46; }
  .when { white-space: nowrap; color: #52525b; font-variant-numeric: tabular-nums; }
  .status { font-weight: 500; color: #3a46b8; }
  .stack { color: #52525b; }
  ul { margin-top: 0.7mm; padding-left: 3.6mm; }
  li { margin-top: 0.35mm; padding-left: 0.6mm; }
  li::marker { color: #a1a1aa; }
  .link { color: #3a46b8; white-space: nowrap; }
  /* Enough gap that text extractors read each group as its own line. */
  .skills p { margin-top: 1mm; }
  .skills p:first-of-type { margin-top: 0; }
  .skills b, .label { font-weight: 600; color: #18181b; }
  .updated { font-size: 7.4pt; color: #71717a; white-space: nowrap; }
</style>
</head>
<body>
<header>
  <div class="row"><h1>${esc(cv.name)}</h1><span class="updated">Updated ${esc(cv.updated)}</span></div>
  <p class="contact">${PHONE ? `${esc(PHONE)}<span class="sep"> | </span>` : ''}<a href="mailto:${esc(cv.email)}">${esc(cv.email)}</a>${cv.links
    .map((l) => `<span class="sep"> | </span><a href="${esc(l.href)}">${esc(l.display ?? l.label)}</a>`)
    .join('')}</p>
  <p class="brief">${brief}</p>
</header>

<section>
  <h2>Profile</h2>
  <p>${esc(cv.summary)}</p>
</section>

<section class="skills">
  <h2>Technical skills</h2>
  ${cv.skills
    .map((g) => `<p data-mark="${esc(g.skills.map((s) => s.id).join(' '))}"><b>${esc(g.label)}:</b> ${g.skills.map((s) => esc(s.pdf ?? s.label)).join(', ')}</p>`)
    .join('\n  ')}
</section>

<section>
  <h2>Experience</h2>
  ${cv.experience
    .map(
      (r) => `<div class="entry" data-mark="${esc(r.id)}">
    <div class="row"><h3>${esc(r.role)}<span class="org">, ${esc(r.company)}, ${esc(r.location)}</span></h3><span class="when">${esc(r.period)}</span></div>
    ${bullets(r.bullets, evidenceInline(r.evidence))}
  </div>`,
    )
    .join('\n  ')}
</section>

<section>
  <h2>Projects</h2>
  ${cv.projects
    .map((p) => {
      const right = [
        SHOWN_STATUS.has(p.status) ? `<span class="status">${esc(STATUS_LABEL[p.status])}</span>` : '',
        p.context ? esc(p.context) : '',
      ].filter(Boolean);
      /* Finished work has no tag, so its right column is free for the link. */
      const linkRight = right.length === 0 && p.evidence?.length;
      return `<div class="entry" data-mark="${esc(p.id)}">
    <div class="row"><h3>${esc(p.name)}<span class="org"><span class="sep"> | </span>${esc(p.stack)}</span></h3><span class="when">${
      linkRight ? evidenceInline(p.evidence).trim() : right.join('<span class="sep"> | </span>')
    }</span></div>
    ${bullets(p.bullets, linkRight ? '' : evidenceInline(p.evidence))}
  </div>`;
    })
    .join('\n  ')}
</section>

<section>
  <h2>Education</h2>
  <div class="entry">
    <div class="row"><h3>${esc(cv.education.degree)}<span class="org">, ${esc(cv.education.university)}, ${esc(cv.education.location)}</span></h3><span class="when">${esc(cv.education.period)}<span class="sep"> | </span>${esc(cv.education.grade)}</span></div>
    ${bullets(cv.education.lines)}
  </div>
</section>

<section>
  <h2>Achievements and interests</h2>
  ${bullets(cv.achievements)}
  <p class="interests"><span class="label">Interests:</span> ${esc(cv.interests)}</p>
</section>

</body>
</html>`;

/* ---------------------------------------------------------------- render */

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('No Chrome or Chromium found. Set CHROME_PATH.');
  return found;
}

/* --sheet: the same page as a picture, plus where each entry is on it. */
if (SHEET) {
  const { default: sharp } = await import('sharp');
  const dir = mkdtempSync(join(tmpdir(), 'cv-sheet-'));
  try {
    const page = join(dir, 'cv.html');
    const shot = join(dir, 'sheet.png');
    // On screen @page does nothing, so the margins become padding.
    const [w, h] = [794, 1123];
    const screen = `<style>html{background:#fff;overflow:hidden}body{width:${w}px;height:${h}px;padding:10mm 14mm 9mm}</style>
<script>document.fonts.ready.then(()=>{const m={};document.querySelectorAll('[data-mark]').forEach(e=>{const r=e.getBoundingClientRect();for(const id of e.dataset.mark.split(' '))m[id]=[+(r.top/${h}).toFixed(4),+(r.bottom/${h}).toFixed(4)]});document.body.dataset.marks=JSON.stringify(m)})</script>`;
    writeFileSync(page, html.replace('</head>', `${screen}</head>`), 'utf8');
    const run = (...args) => {
      const out = spawnSync(
        findChrome(),
        ['--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${join(dir, 'profile')}`,
          '--hide-scrollbars', `--window-size=${w},${h}`, '--virtual-time-budget=4000', ...args, pathToFileURL(page).href],
        { encoding: 'utf8', timeout: 60_000 },
      );
      if (out.status !== 0) throw new Error(`Chrome failed (${out.status}): ${out.stderr}`);
      return out.stdout;
    };
    run('--force-device-scale-factor=2', `--screenshot=${shot}`);
    const marks = run('--dump-dom').match(/data-marks="([^"]+)"/)?.[1].replace(/&quot;/g, '"');
    if (!marks) throw new Error('Could not measure the entries.');
    const out = join(ROOT, 'src', 'lib', 'cv-sheet');
    await sharp(shot).resize(832).webp({ quality: 72 }).toFile(`${out}.webp`);
    writeFileSync(`${out}.json`, JSON.stringify(JSON.parse(marks), null, 2) + '\n');
    console.log(`Wrote ${out}.webp (${Math.round(statSync(`${out}.webp`).size / 1024)} KB) and .json`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  process.exit(0);
}

/* Chrome writes into a fresh temp dir; the draft only replaces OUT after every
   check below passes, so a failed run never publishes a bad or stale PDF. */
const work = mkdtempSync(join(tmpdir(), 'cv-pdf-'));
const draft = join(work, 'cv.pdf');
try {
  const page = join(work, 'cv.html');
  writeFileSync(page, html, 'utf8');
  const result = spawnSync(
    findChrome(),
    [
      '--headless',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${join(work, 'profile')}`,
      '--no-pdf-header-footer',
      '--run-all-compositor-stages-before-draw',
      '--virtual-time-budget=4000',
      `--print-to-pdf=${draft}`,
      pathToFileURL(page).href,
    ],
    { encoding: 'utf8', timeout: 60_000 },
  );
  if (result.status !== 0 || !existsSync(draft)) {
    throw new Error(`Chrome failed (${result.status}): ${result.stderr}`);
  }

  /* --------------------------------------------------------------- checks */

  const bytes = readFileSync(draft);
  const raw = bytes.toString('latin1');
  const pages = (raw.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  if (pages !== 1) {
    throw new Error(`The CV must fit on one page; Chrome produced ${pages}. Trim content before type size.`);
  }
  if (!/FontFile2/.test(raw) || /\/Subtype\s*\/Type3/.test(raw)) {
    throw new Error('Inter must embed as TrueType (FontFile2), never as Type 3 glyphs.');
  }
  if (!PRIVATE && /\+44|07\d{3}/.test(html)) {
    throw new Error('A phone number reached the public PDF.');
  }

  const size = statSync(draft).size;
  copyFileSync(draft, OUT);
  if (PRIVATE) {
    console.log(`Wrote private copy ${OUT} (${pages} page, ${Math.round(size / 1024)} KB)`);
  } else {
    writeFileSync(
      META,
      JSON.stringify({ pages, bytes: size, kb: Math.round(size / 1024), updatedIso: cv.updatedIso }, null, 2) + '\n',
    );
    console.log(`Wrote ${OUT} (${pages} page, ${Math.round(size / 1024)} KB) and ${META}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
