'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Mail, Menu, X } from 'lucide-react';
import { NAV_ITEMS } from '@/lib/navigation';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

/* A flick closes it from anywhere; a slow drag has to mean it. */
const DISMISS_VELOCITY = 500;
const DISMISS_DISTANCE = 110;

/* The form is already on screen, or the page is a document. */
const NO_CONTACT_SHORTCUT = ['/contact', '/cv'];

/*
 * Below md: one pill in thumb reach that opens a sheet with every page.
 *
 * Built on a native modal <dialog>, so the focus trap, the inert background,
 * Escape and returning focus to the button are the browser's work rather than
 * ours. Framer only does what CSS cannot here: following a finger and leaving
 * at the speed it was let go.
 */
export default function MobileNav({
  activeIndex,
  origin,
}: {
  activeIndex: number;
  origin: string;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const reduce = useReducedMotion();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = 'hidden';

    /* Rotating a tablet past md hides this whole component. Left open, the
       invisible dialog would keep the rest of the page inert. */
    const desktop = window.matchMedia('(min-width: 768px)');
    const onChange = () => {
      if (!desktop.matches) return;
      dialog?.close();
      setOpen(false);
    };
    desktop.addEventListener('change', onChange);
    return () => {
      document.body.style.overflow = '';
      desktop.removeEventListener('change', onChange);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="md:hidden">
      <div className="fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-50 flex justify-center pointer-events-none">
        <div className="material pointer-events-auto flex items-center gap-1 rounded-full p-1.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className="flex h-11 items-center gap-3 rounded-full pl-4 pr-5 text-sm font-medium text-ink transition-transform duration-[280ms] ease-out-strong active:scale-[0.97] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
          >
            <Menu className="h-[18px] w-[18px]" strokeWidth={1.5} />
            Menu
          </button>
          {!NO_CONTACT_SHORTCUT.includes(pathname) && (
            <Link
              href={`${origin}/contact`}
              aria-label="Get in touch"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.07] text-glow transition-transform duration-[280ms] ease-out-strong active:scale-[0.95] active:duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
            >
              <Mail className="h-[18px] w-[18px]" strokeWidth={1.5} />
            </Link>
          )}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-label="Menu"
        onCancel={(event) => {
          // Escape and the Android back gesture: leave with the animation.
          event.preventDefault();
          close();
        }}
        className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
      >
        <AnimatePresence onExitComplete={() => dialogRef.current?.close()}>
          {open && (
            <motion.div
              key="scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
              onClick={close}
              className="absolute inset-0 bg-abyss/75"
            />
          )}
          {open && (
            <motion.div
              key="sheet"
              initial={reduce ? { opacity: 0 } : { y: '105%' }}
              animate={reduce ? { opacity: 1 } : { y: 0 }}
              exit={
                reduce
                  ? { opacity: 0 }
                  : { y: '105%', transition: { duration: 0.24, ease: EASE_OUT } }
              }
              transition={{ duration: reduce ? 0.2 : 0.42, ease: EASE_DRAWER }}
              drag={reduce ? false : 'y'}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.04, bottom: 1 }}
              onDragEnd={(_, info) => {
                if (
                  info.velocity.y > DISMISS_VELOCITY ||
                  info.offset.y > DISMISS_DISTANCE
                )
                  close();
              }}
              className="sheet absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[2rem] px-3 pb-3 pt-2.5 [scrollbar-width:none] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),inset_0_0_0_1px_rgba(255,255,255,0.05)]"
            >
              <span
                aria-hidden
                className="mx-auto block h-1 w-9 rounded-full bg-white/15"
              />
              <div className="flex items-center justify-between pl-4 pt-1">
                <p className="text-sm text-ink-dim">Menu</p>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close menu"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-ink-dim active:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60"
                >
                  <X className="h-[18px] w-[18px]" strokeWidth={1.5} />
                </button>
              </div>
              <nav aria-label="Main">
                <ul>
                  {NAV_ITEMS.map((item, index) => {
                    const active = index === activeIndex;
                    return (
                      <li key={item.href}>
                        <Link
                          href={`${origin}${item.href}`}
                          onClick={close}
                          draggable={false}
                          aria-current={active ? 'page' : undefined}
                          className={`flex h-[3.25rem] items-center justify-between rounded-2xl px-4 text-2xl font-semibold tracking-tight transition-colors duration-200 active:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow/60 ${
                            active ? 'bg-white/[0.06] text-ink' : 'text-ink-dim'
                          }`}
                        >
                          {item.label}
                          {active && (
                            <span
                              aria-hidden
                              className="h-1.5 w-1.5 rounded-full bg-glow"
                            />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>
    </div>
  );
}
