'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { skillBox } from '@/lib/cv-skills';
import { Code, Flow, Logs, Loop, Pods, Radar, Signals } from './drawings';

/*
 * The stack. Every skill something on this CV backs up is a button, and one
 * box follows the pointer from skill to skill: a small drawing, a sentence and
 * links to the entries that used it.
 *
 * The box sits beside the skill where there is room, so the rest of the column
 * stays reachable, and under it on a phone. A mouse opens it by resting; a
 * press (any pointer, or Enter) keeps it open until Esc, a press elsewhere or a
 * second press. It is one element that moves, so nothing flickers on the way.
 */
export type Skill = { id: string; label: string; used: { id: string; label: string }[] };
export type SkillGroup = { label: string; skills: Skill[] };

const ART = { pods: Pods, loop: Loop, signals: Signals, logs: Logs, radar: Radar };

function Drawing({ id }: { id: string }) {
  const box = skillBox[id];
  if ('code' in box) return <Code lines={box.code} />;
  if ('flow' in box) return <Flow steps={box.flow} />;
  return ART[box.art];
}

type Shown = { skill: Skill; open: boolean; pinned: boolean };

export default function Skills({ groups }: { groups: SkillGroup[] }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const now = useRef(shown);
  now.current = shown;

  const button = (id: string) => root.current?.querySelector<HTMLButtonElement>(`[data-skill="${id}"]`);
  const show = useCallback((skill: Skill, pinned: boolean, wait = 0) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown({ skill, open: true, pinned }), wait);
  }, []);
  const hide = useCallback((wait = 0) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShown((s) => s && { ...s, open: false, pinned: false }), wait);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Place it. Measured after it is drawn, because each box is its own height.
  useLayoutEffect(() => {
    const el = box.current;
    const home = root.current;
    if (!shown?.open || !el || !home) return;
    let end = 0;
    const place = () => {
      const from = button(shown.skill.id)?.getBoundingClientRect();
      if (!from) return;
      const frame = home.getBoundingClientRect();
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      let x: number;
      let y: number;
      let origin: string;
      if (frame.width >= 900) {
        const right = from.right + 12 + w <= Math.max(frame.right, innerWidth - 24);
        x = right ? from.right + 12 : from.left - 12 - w;
        // Level with the skill, but never under the menu or past the bottom.
        y = Math.max(84, Math.min(from.top - 28, innerHeight - h - 20));
        origin = `${right ? '0%' : '100%'} ${from.top + from.height / 2 - y}px`;
      } else {
        x = Math.max(frame.left, Math.min(from.left + from.width / 2 - w / 2, frame.right - w));
        const under = from.bottom + 8 + h <= innerHeight - 12 || from.top - h - 8 < 76;
        y = under ? from.bottom + 8 : from.top - h - 8;
        origin = `${from.left + from.width / 2 - x}px ${under ? '0%' : '100%'}`;
      }
      end = y + h;
      el.style.transform = `translate3d(${Math.round(x - frame.left)}px, ${Math.round(y - frame.top)}px, 0)`;
      (el.firstElementChild as HTMLElement).style.transformOrigin = origin;
    };
    place();
    // On a phone it opens under the finger, often with its end below the
    // screen (and the menu bar is there too): bring it up, not past its skill.
    if (shown.pinned && home.offsetWidth < 900) {
      const mine = button(shown.skill.id)!.getBoundingClientRect();
      const by = Math.min(end + 88 - innerHeight, mine.top - 16);
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (by > 0) scrollBy({ top: by, behavior: calm ? 'instant' : 'smooth' });
    }
    // From here on it travels; the first time it simply is there.
    const next = requestAnimationFrame(() => el.setAttribute('data-moves', ''));
    window.addEventListener('resize', place);
    return () => {
      cancelAnimationFrame(next);
      window.removeEventListener('resize', place);
    };
  }, [shown]);
  useEffect(() => {
    if (shown?.open) return;
    const el = box.current;
    const end = window.setTimeout(() => el?.removeAttribute('data-moves'), 200);
    return () => clearTimeout(end);
  }, [shown?.open]);

  useEffect(() => {
    if (!shown?.open) return;
    const key = (e: KeyboardEvent) => {
      const at = now.current;
      if (!at) return;
      const mine = button(at.skill.id);
      const links = box.current?.querySelectorAll('a') ?? [];
      if (e.key === 'Escape') {
        if (box.current?.contains(document.activeElement)) mine?.focus();
        hide();
      } else if (e.key === 'Tab' && at.pinned && links.length) {
        // The box belongs right after its skill, wherever it is in the page.
        const focus = document.activeElement;
        if (!e.shiftKey && focus === mine) {
          e.preventDefault();
          links[0].focus();
        } else if (focus === (e.shiftKey ? links[0] : links[links.length - 1])) {
          if (e.shiftKey) e.preventDefault();
          mine?.focus();
          if (!e.shiftKey) hide();
        }
      }
    };
    const press = (e: PointerEvent) => {
      const at = e.target as Element;
      if (!box.current?.contains(at) && !at.closest('[data-skill]')) hide();
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', press);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', press);
    };
  }, [shown?.open, hide]);

  const live = shown?.open ? shown.skill.id : null;
  const entry = shown && skillBox[shown.skill.id];
  return (
    <div ref={root} className="relative mt-8">
      <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-5 lg:gap-x-4">
        {groups.map((group) => (
          <div key={group.label}>
            <h3 className="text-[13px] font-medium leading-snug text-ink-dim lg:min-h-[2.5rem]">{group.label}</h3>
            <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:items-start">
              {group.skills.map((skill) =>
                skill.used.length ? (
                  <li key={skill.id}>
                    <button
                      type="button"
                      data-skill={skill.id}
                      aria-expanded={live === skill.id}
                      aria-controls="skill-box"
                      className="skill"
                      onPointerEnter={(e) => {
                        if (e.pointerType !== 'mouse' || shown?.pinned) return;
                        show(skill, false, shown?.open ? 0 : 70);
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === 'mouse' && !shown?.pinned) hide(160);
                      }}
                      onClick={() => (live === skill.id && shown?.pinned ? hide() : show(skill, true))}
                    >
                      {skill.label}
                    </button>
                  </li>
                ) : (
                  // Nothing here backs it up yet, so it does not offer to.
                  <li key={skill.id} className="skill skill-plain">
                    {skill.label}
                  </li>
                )
              )}
            </ul>
          </div>
        ))}
      </div>

      <div ref={box} id="skill-box" className="skill-box" data-open={shown?.open || undefined}>
        <div
          className="skill-card"
          onPointerEnter={() => clearTimeout(timer.current)}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse' && !shown?.pinned) hide(160);
          }}
        >
          {shown && entry && (
            <div key={shown.skill.id} className="skill-in" aria-live="polite">
              <div aria-hidden="true" className="skill-art">
                <Drawing id={shown.skill.id} />
              </div>
              <div className="p-5">
                <p className="text-base font-semibold tracking-tight text-ink">{shown.skill.label}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-dim">{entry.note}</p>
                <ul className="mt-4 space-y-0.5 text-sm">
                  {shown.skill.used.map((use) => (
                    <li key={use.id}>
                      <a href={`#${use.id}`} onClick={() => hide()} className="skill-link">
                        {use.label}
                        <ArrowDown aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
