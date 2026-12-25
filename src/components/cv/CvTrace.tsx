'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/*
 * "Stack, with receipts".
 *
 * A skill list is a claim; this makes every claim auditable. Pressing a
 * skill lights the trace bar on each entry that evidences it and lists those
 * entries as jump links right under the rail, which matters on a phone, where
 * the entries are above the viewport when the rail is reached. Hovering an
 * entry (mouse only) lights the skills it evidences, so the join reads in both
 * directions.
 *
 * Rules this file keeps:
 * - Nothing is hidden or dimmed. Dimming the rest to make matches pop would
 *   push readable text under 2:1 contrast (WCAG 1.4.3) and would strobe the
 *   page during cursor travel. Matches are marked, the rest is untouched, so
 *   Ctrl+F and print never see a different document.
 * - React owns only what is announced: the pinned skill (aria-pressed and the
 *   live region) and the hover preview. Entries live in server-rendered HTML,
 *   so their highlight is a direct `data-trace` attribute write, the same
 *   pattern SpotlightCursor uses for per-pointer styling. No per-frame state.
 * - Skills nothing on the CV evidences render as plain text: a button that
 *   lights nothing would be a claim without a receipt.
 * - Touch never previews (pointerType check, not matchMedia; see
 *   MagneticDockItem), so a tap is always a deliberate pin.
 */

export type TraceReceipt = { id: string; label: string };
export type TraceSkill = { id: string; label: string; receipts: TraceReceipt[] };
export type TraceGroup = { label: string; skills: TraceSkill[] };

const LEDGER_ID = 'cv-ledger';
/** Skills that also open a preview beside the CV (CvDesk). */
const PREVIEWS: Record<string, string> = { rl: 'ppo', kepler: 'kepler' };

export default function CvTrace({ groups }: { groups: TraceGroup[] }) {
  const [pinned, setPinned] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  /* Skills lit by hovering an entry: the reverse direction of the join. */
  const [lit, setLit] = useState<ReadonlySet<string>>(() => new Set());
  const announce = useRef<HTMLParagraphElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const receiptsRef = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => {
    const map = new Map<string, TraceSkill>();
    for (const g of groups) for (const s of g.skills) map.set(s.id, s);
    return map;
  }, [groups]);

  /* A pin wins over a hover preview, so the receipts a keyboard user may be
     tabbing through never change under them because a mouse passed by. */
  const active = pinned ?? preview;
  const activeSkill = active ? byId.get(active) : undefined;

  /* Entry highlight: attribute writes on server-rendered nodes. */
  useEffect(() => {
    const ledger = document.getElementById(LEDGER_ID);
    if (!ledger) return;
    ledger.querySelectorAll<HTMLElement>('[data-uses]').forEach((el) => {
      const on = !!active && (el.dataset.uses ?? '').split(' ').includes(active);
      el.toggleAttribute('data-trace', on);
    });
  }, [active]);

  /* Reverse direction: hovering an entry lights its skills. Mouse only. */
  useEffect(() => {
    const ledger = document.getElementById(LEDGER_ID);
    if (!ledger) return;
    let current: HTMLElement | null = null;

    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const entry = (event.target as Element).closest<HTMLElement>('[data-uses]');
      if (entry === current) return;
      current = entry;
      const uses = entry?.dataset.uses?.trim();
      setLit(uses ? new Set(uses.split(' ')) : new Set());
    };
    const onLeave = () => {
      current = null;
      setLit(new Set());
    };

    ledger.addEventListener('pointerover', onOver);
    ledger.addEventListener('pointerleave', onLeave);
    return () => {
      ledger.removeEventListener('pointerover', onOver);
      ledger.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  /* Escape clears a pin from anywhere on the page. */
  useEffect(() => {
    if (!pinned) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // Clearing unmounts the receipts; if focus is in them, hand it back
        // to the skill that opened them instead of dropping it on <body>.
        if (receiptsRef.current?.contains(document.activeElement)) {
          rootRef.current
            ?.querySelector<HTMLButtonElement>(`[data-skill="${pinned}"]`)
            ?.focus();
        }
        setPinned(null);
        setPreview(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pinned]);

  /* Announce pins and clears only; previews would chatter on every hover. */
  useEffect(() => {
    const node = announce.current;
    if (!node) return;
    const skill = pinned ? byId.get(pinned) : undefined;
    node.textContent = skill
      ? `${skill.label}: evidenced in ${skill.receipts.length} ${
          skill.receipts.length === 1 ? 'place' : 'places'
        }, listed below the skills.`
      : '';
  }, [pinned, byId]);

  const toggle = useCallback((id: string) => {
    setPinned((prev) => (prev === id ? null : id));
    // A second press must clear immediately, not keep showing the preview of
    // the button the pointer is still resting on.
    setPreview(null);
  }, []);

  return (
    <div ref={rootRef} className="mt-6">
      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.label}>
            <h3 className="text-xs font-medium text-ink">{group.label}</h3>
            {/* -ml-1.5 puts chip text on the same edge as the group heading. */}
            <ul className="-ml-1.5 mt-1.5 flex flex-wrap gap-x-0.5">
              {group.skills.map((skill) =>
                skill.receipts.length === 0 ? (
                  <li
                    key={skill.id}
                    className="px-1.5 py-1 font-mono text-xs leading-[1.6] text-ink-dim"
                  >
                    {skill.label}
                  </li>
                ) : (
                  <li key={skill.id}>
                    <button
                      type="button"
                      data-skill={skill.id}
                      data-preview={PREVIEWS[skill.id]}
                      aria-pressed={pinned === skill.id}
                      onClick={() => toggle(skill.id)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setPreview(skill.id)}
                      onPointerLeave={() => setPreview(null)}
                      data-lit={lit.has(skill.id) || undefined}
                      data-active={active === skill.id || undefined}
                      /* Outline, not ring: the pressed and lit states own box-shadow, and a
                         ring is a box-shadow too, so it would vanish on a pinned skill. */
                      className="cv-skill rounded-md px-1.5 py-1 font-mono text-xs leading-[1.6] text-ink-dim [@media(pointer:coarse)]:py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-glow/70"
                    >
                      {skill.label}
                    </button>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </div>

      {/* Receipts: the jump links. Always in the DOM so the rail never
          changes height under the pointer; empty until a skill is active. */}
      <div ref={receiptsRef} className="cv-receipts-slot mt-6 min-h-[5.5rem] text-[13px] leading-relaxed">
        {activeSkill ? (
          <div className="cv-receipts">
            <p className="text-ink-dim">
              <span className="text-ink">{activeSkill.label}</span>, used in:
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {activeSkill.receipts.map((r) => (
                <li key={r.id}>
                  <a
                    href={`#${r.id}`}
                    className="inline-flex py-0.5 text-glow transition-colors duration-[280ms] ease-out-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 rounded-sm"
                  >
                    {r.label}
                  </a>
                </li>
              ))}
            </ul>
            {pinned && (
              <p className="mt-2 font-mono text-[11px] text-ink-dim">
                Press it again or Esc to clear.
              </p>
            )}
          </div>
        ) : null}
      </div>

      <p ref={announce} role="status" aria-live="polite" className="sr-only" />
    </div>
  );
}
