"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  A11Y_TEXT_SCALE_STEPS,
  applyA11yPrefs,
  DEFAULT_A11Y_PREFS,
  readA11yPrefs,
  writeA11yPrefs,
  type A11yPrefs,
} from "@/lib/accessibility-prefs";

/**
 * A floating, built-in accessibility toolbar. Deliberately not a remote script
 * from an outside host: everything here is reviewed code in this repository,
 * it never calls another server, and every preference stays only in the
 * visitor's own browser (see accessibility-prefs.ts).
 */
export default function AccessibilityWidget() {
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  // Lazy init only: the server always renders the default, and the panel that
  // would show these values stays closed (and absent from the DOM) until a
  // visitor opens it, so reading storage here cannot cause a hydration mismatch.
  const [prefs, setPrefs] = useState<A11yPrefs>(() =>
    typeof window === "undefined" ? DEFAULT_A11Y_PREFS : readA11yPrefs()
  );

  useEffect(() => {
    applyA11yPrefs(prefs);
    writeA11yPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) panelRef.current?.querySelector<HTMLElement>("button, a")?.focus();
  }, [open]);

  function update(patch: Partial<A11yPrefs>) {
    setPrefs((current) => ({ ...current, ...patch }));
  }

  function stepTextScale(direction: 1 | -1) {
    const steps = A11Y_TEXT_SCALE_STEPS;
    const index = steps.indexOf(prefs.textScale);
    const nextIndex = Math.min(steps.length - 1, Math.max(0, index + direction));
    update({ textScale: steps[nextIndex] });
  }

  function reset() {
    setPrefs(DEFAULT_A11Y_PREFS);
  }

  const toggles: { key: keyof A11yPrefs; label: string }[] = [
    { key: "invert", label: "ניגודיות גבוהה" },
    { key: "grayscale", label: "גווני אפור" },
    { key: "underlineLinks", label: "הדגשת קישורים בקו תחתון" },
    { key: "readable", label: "ריווח טקסט לקריאה נוחה" },
    { key: "stopMotion", label: "עצירת אנימציות" },
  ];

  return (
    <div className="fixed bottom-4 left-4 z-[95] sm:bottom-5 sm:left-5">
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="region"
          aria-label="תפריט נגישות"
          className="mb-3 w-[min(19rem,calc(100vw-2rem))] rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-2xl shadow-violet-900/20"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-slate-900">תפריט נגישות</h2>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                toggleRef.current?.focus();
              }}
              className="rounded-full px-2.5 py-1 text-sm font-semibold text-violet-800 hover:bg-violet-50"
            >
              סגירה
            </button>
          </div>

          <div className="mt-3">
            <span className="block text-sm font-semibold text-slate-800">גודל טקסט</span>
            <div className="mt-1.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepTextScale(-1)}
                disabled={prefs.textScale === A11Y_TEXT_SCALE_STEPS[0]}
                aria-label="הקטנת טקסט"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-50 text-lg font-bold text-violet-900 disabled:opacity-40"
              >
                א-
              </button>
              <span className="min-w-[3.5rem] text-center text-sm font-semibold text-slate-700" aria-live="polite">
                {prefs.textScale}%
              </span>
              <button
                type="button"
                onClick={() => stepTextScale(1)}
                disabled={prefs.textScale === A11Y_TEXT_SCALE_STEPS[A11Y_TEXT_SCALE_STEPS.length - 1]}
                aria-label="הגדלת טקסט"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-50 text-lg font-bold text-violet-900 disabled:opacity-40"
              >
                א+
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            {toggles.map((item) => {
              const pressed = Boolean(prefs[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => update({ [item.key]: !pressed } as Partial<A11yPrefs>)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                    pressed ? "bg-violet-800 text-white" : "bg-violet-50 text-violet-900 hover:bg-violet-100"
                  }`}
                >
                  <span>{item.label}</span>
                  <span aria-hidden="true">{pressed ? "פעיל" : "כבוי"}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-violet-100 pt-3">
            <button
              type="button"
              onClick={reset}
              className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
            >
              איפוס הגדרות
            </button>
            <Link
              href="/accessibility"
              className="text-sm font-semibold text-violet-800 underline-offset-2 hover:underline"
            >
              הצהרת נגישות
            </Link>
          </div>
        </div>
      ) : null}

      <button
        ref={toggleRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "סגירת תפריט נגישות" : "פתיחת תפריט נגישות"}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-800 text-white shadow-xl shadow-violet-900/20 ring-2 ring-violet-200"
      >
        <AccessibilityIcon />
      </button>
    </div>
  );
}

function AccessibilityIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-7 w-7" aria-hidden="true">
      <circle cx="12" cy="4.5" r="1.8" />
      <path d="M4.5 8.5c2.3.9 5 1.4 7.5 1.4s5.2-.5 7.5-1.4" />
      <path d="M12 9.9V21" />
      <path d="M8.5 21l1.8-6.5h3.4L15.5 21" />
      <path d="M9 13.5 7 16" />
      <path d="M15 13.5 17 16" />
    </svg>
  );
}
