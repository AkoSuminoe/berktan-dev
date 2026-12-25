import type { ReactNode } from 'react';
import type { CodeLine } from '@/lib/cv-skills';

/*
 * The small drawings on /cv. They explain an idea; none of them is a
 * measurement, and the page says so.
 */

const Art = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 320 180" fill="none" strokeLinecap="round" strokeLinejoin="round" className="cvp h-full w-full">
    {children}
  </svg>
);

const LINE = 'rgba(255,255,255,.28)';
const SOFT = 'rgba(255,255,255,.1)';
const GLOW = '#828fff';
const INK = '#f5f5f7';

/** Load comes and goes; copies of the service follow it. */
export const Pods = (
  <Art>
    <path d="M20 150h280" stroke={SOFT} />
    <path className="cvp-draw" pathLength={1} d="M20 132c30 0 34-14 58-14s30-66 66-66 34 44 62 44 30 40 94 40" stroke={GLOW} strokeWidth={2} />
    {Array.from({ length: 8 }, (_, i) => (
      <rect key={i} className={i < 2 ? undefined : `cvp-pod cvp-pod-${Math.min(3, Math.floor(i / 2))}`} x={28 + i * 34} y={156} width={26} height={14} rx={4} fill="rgba(130,143,255,.16)" stroke={GLOW} />
    ))}
    <text x={20} y={26} fill="#9d9da7" fontSize={11}>load</text>
    <text x={300} y={26} fill="#9d9da7" fontSize={11} textAnchor="end">pods</text>
  </Art>
);

/** The loop every reinforcement learning agent runs. */
export const Loop = (
  <Art>
    <rect x={26} y={62} width={92} height={56} rx={14} fill="rgba(130,143,255,.14)" stroke={GLOW} />
    <rect x={202} y={62} width={92} height={56} rx={14} stroke={LINE} />
    <text x={72} y={95} fill={INK} fontSize={13} fontWeight={600} textAnchor="middle">Policy</text>
    <text x={248} y={95} fill={INK} fontSize={13} fontWeight={600} textAnchor="middle">Cluster</text>
    <path d="M72 62C82 22 238 22 248 62" stroke={LINE} />
    <path d="M248 118c-10 40-166 40-176 0" stroke={LINE} />
    <text x={160} y={24} fill="#9d9da7" fontSize={11} textAnchor="middle">action</text>
    <text x={160} y={168} fill="#9d9da7" fontSize={11} textAnchor="middle">state and reward</text>
    <circle className="cvp-orbit" r={5} fill={GLOW} style={{ offsetPath: 'path("M72 62C82 22 238 22 248 62L248 118C238 158 82 158 72 118Z")' }} />
    <g className="cvp-step">
      <path d="M146 90h28" stroke={INK} strokeWidth={2} />
      <path d="M142 80v20M178 80v20" stroke={GLOW} strokeWidth={2} />
    </g>
  </Art>
);

/** Two estimates of one quantity that do not agree. */
export const Signals = (
  <Art>
    <path d="M20 156h280M20 24v132" stroke={SOFT} />
    <path className="cvp-draw" pathLength={1} d="M24 120c34-6 42-52 78-50s40 38 76 30 44-58 118-48" stroke={GLOW} strokeWidth={2} />
    <path className="cvp-draw cvp-late" pathLength={1} d="M24 130c30 0 48-30 80-34s44 22 80 14 50-30 112-30" stroke={LINE} strokeWidth={2} />
    <text x={300} y={42} fill={GLOW} fontSize={11} textAnchor="end">Kepler estimate</text>
    <text x={300} y={104} fill="#9d9da7" fontSize={11} textAnchor="end">CPU model</text>
  </Art>
);

/** A wall of lines, a few of them the same problem, one report. */
export const Logs = (
  <Art>
    {Array.from({ length: 10 }, (_, i) => {
      const bad = i === 2 || i === 5 || i === 8;
      return (
        <rect key={i} className={bad ? `cvp-log cvp-log-${i}` : 'cvp-dim'} x={22} y={18 + i * 15} width={[108, 84, 122, 96, 70, 118, 88, 104, 126, 78][i]} height={5} rx={2.5} fill={bad ? GLOW : LINE} />
      );
    })}
    <g className="cvp-report">
      <rect x={190} y={38} width={108} height={104} rx={12} fill="rgba(130,143,255,.1)" stroke={GLOW} />
      <text x={204} y={62} fill={INK} fontSize={12} fontWeight={600}>Incident</text>
      <path d="M204 78h78M204 92h64M204 106h72M204 120h40" stroke={LINE} strokeWidth={4} />
    </g>
  </Art>
);

/** The one number on the CV worth drawing. */
export const Coverage = (
  <Art>
    <circle cx={96} cy={90} r={52} stroke={SOFT} strokeWidth={9} />
    <circle className="cvp-ring" pathLength={100} cx={96} cy={90} r={52} stroke={GLOW} strokeWidth={9} strokeDasharray="86 100" transform="rotate(-90 96 90)" />
    <text x={96} y={97} fill={INK} fontSize={22} fontWeight={600} textAnchor="middle">86%</text>
    <text x={184} y={58} fill="#9d9da7" fontSize={11}>pytest coverage</text>
    {['cli', 'core', 'models'].map((t, i) => (
      <g key={t} className={`cvp-row cvp-row-${i}`}>
        <rect x={184} y={70 + i * 26} width={108} height={20} rx={6} fill="rgba(255,255,255,.05)" />
        <text x={194} y={84 + i * 26} fill={INK} fontSize={11}>{t}</text>
        <path d={`M274 ${80 + i * 26}l3.5 3.5 7-7`} stroke={GLOW} strokeWidth={2} />
      </g>
    ))}
  </Art>
);

/** Radar on the left, someone sits down, the machine on the right wakes. */
export const Radar = (
  <Art>
    <rect x={24} y={76} width={22} height={28} rx={4} fill="rgba(130,143,255,.16)" stroke={GLOW} />
    {[0, 1, 2].map((i) => (
      <path key={i} className={`cvp-wave cvp-wave-${i}`} d={`M${62 + i * 18} ${70 - i * 11}q${14 + i * 5} ${20 + i * 11} 0 ${40 + i * 22}`} stroke={GLOW} strokeWidth={2} />
    ))}
    <g className="cvp-walk" stroke={INK} strokeWidth={2.5}>
      <circle cx={162} cy={62} r={9} />
      <path d="M162 72v32h20v26M162 82l18 8" />
    </g>
    <path d="M150 104v26M150 104h16" stroke={LINE} strokeWidth={2.5} />
    <rect x={236} y={44} width={48} height={92} rx={7} stroke={LINE} strokeWidth={2} />
    <circle className="cvp-power" cx={260} cy={62} r={5} fill={GLOW} />
    <circle className="cvp-power" cx={260} cy={104} r={15} stroke={GLOW} strokeWidth={2} />
  </Art>
);

const TONE = { key: GLOW, dim: '#6f6f7a' };

/** A few lines of the language, typed in one after another. */
export const Code = ({ lines }: { lines: CodeLine[] }) => (
  <Art>
    {lines.map((line, i) => {
      const y = 90 + (i - (lines.length - 1) / 2) * 25;
      return (
        <text key={i} x={24} y={y + 4} fontSize={12} fontFamily="var(--font-geist-mono), monospace" xmlSpace="preserve" className="cvp-type" style={{ animationDelay: `${i * 130}ms` }}>
          {line.map(([text, tone], n) => (
            <tspan key={n} fill={tone ? TONE[tone] : INK}>
              {text}
            </tspan>
          ))}
        </text>
      );
    })}
  </Art>
);

/** Something passing through three places, each lighting as it arrives. */
export const Flow = ({ steps }: { steps: readonly [string, string, string] }) => (
  <Art>
    <path d="M56 80h208" stroke={SOFT} strokeWidth={2} />
    <path className="cvp-draw" pathLength={1} d="M56 80h208" stroke={GLOW} strokeWidth={2} />
    {steps.map((step, i) => (
      <g key={step} className="cvp-stop" style={{ animationDelay: `${i * 260}ms` }}>
        <circle cx={56 + i * 104} cy={80} r={21} fill="#15151d" stroke={GLOW} strokeWidth={1.5} />
        {i === 0 && <path d="M50 74l7 6-7 6" stroke={INK} strokeWidth={2} />}
        {i === 1 && <path d="M151 74h18M151 80h18M151 86h11" stroke={INK} strokeWidth={2} />}
        {i === 2 && <path d="M257 80l5 5 9-10" stroke={INK} strokeWidth={2} />}
        <text x={56 + i * 104} y={128} fill={INK} fontSize={12.5} textAnchor="middle">
          {step}
        </text>
      </g>
    ))}
    <circle className="cvp-run" cx={56} cy={80} r={4} fill={INK} />
  </Art>
);
