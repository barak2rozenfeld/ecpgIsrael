"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  IDLE_TIMEOUT_MS,
  IDLE_WARNING_MS,
  LAST_ACTIVITY_KEY,
} from "@/lib/session";
import { SIGNED_OUT_KEY } from "@/lib/local-drafts";
import { discardUnsavedWork, flushUnsavedWork } from "@/lib/unsaved-work";

function readLastActivity() {
  try {
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) ? value : Date.now();
  } catch {
    return Date.now();
  }
}

function writeLastActivity() {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

let loggingOut = false;

async function logoutIdle() {
  if (loggingOut) return;
  loggingOut = true;
  // Save first. What could not be saved waits in this browser for the same user.
  await flushUnsavedWork(8000);
  try {
    await fetch("/auth/signout?reason=idle", { method: "POST" });
  } catch {
    /* ignore */
  }
  // A full page load on purpose, so nothing from the old session stays in memory.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/login?reason=idle";
}

export default function IdleSession() {
  const [signedIn, setSignedIn] = useState(false);
  const [warning, setWarning] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = createClient();
    // Read before anything writes a new time. The browser may have been closed
    // for hours, and then the stored time is the only record of it.
    const storedActivity = readLastActivity();
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      if (!user) return;
      // A sign-in after the last activity is a new visit, not an idle one.
      const signedInAt = Date.parse(user.last_sign_in_at ?? "") || 0;
      const lastSeen = Math.max(storedActivity, signedInAt);
      if (Date.now() - lastSeen >= IDLE_TIMEOUT_MS) {
        void logoutIdle();
        return;
      }
      setSignedIn(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // The first event only repeats the stored session, which is checked above.
      if (event === "INITIAL_SESSION") return;
      const next = Boolean(session?.user);
      setSignedIn(next);
      if (!next) setWarning(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // Someone signed out in another tab, so this tab closes its report too.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SIGNED_OUT_KEY || !event.newValue) return;
      discardUnsavedWork();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login";
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!signedIn) return;

    writeLastActivity();

    const mark = () => {
      writeLastActivity();
      setWarning(false);
    };

    const events: Array<keyof WindowEventMap> = [
      "click",
      "keydown",
      "mousemove",
      "scroll",
      "touchstart",
    ];
    events.forEach((event) => window.addEventListener(event, mark, { passive: true }));

    const timer = window.setInterval(() => {
      const idleFor = Date.now() - readLastActivity();
      if (idleFor >= IDLE_TIMEOUT_MS) {
        void logoutIdle();
        return;
      }
      setWarning(idleFor >= IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
    }, 5000);

    return () => {
      events.forEach((event) => window.removeEventListener(event, mark));
      window.clearInterval(timer);
    };
  }, [signedIn]);

  if (!warning) return null;

  return (
    <div
      role="alertdialog"
      aria-labelledby="idle-warning-title"
      className="fixed inset-x-0 top-0 z-[80] border-b border-amber-200 bg-amber-50 px-5 py-3 text-center text-sm font-semibold text-amber-950 shadow-sm"
    >
      <p id="idle-warning-title">
        החיבור ינותק בעוד כמה דקות בגלל חוסר פעילות.
      </p>
      <button
        type="button"
        onClick={() => {
          writeLastActivity();
          setWarning(false);
        }}
        className="mt-2 rounded-full bg-amber-900 px-4 py-1.5 text-sm font-bold text-white"
      >
        להמשיך בחיבור
      </button>
    </div>
  );
}
