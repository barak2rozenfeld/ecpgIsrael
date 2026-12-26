"use client";

import { useEffect, useState } from "react";
import {
  DEPLOY_RELOAD_KEY,
  DEPLOY_RELOAD_PARAM,
} from "@/lib/deploy-recovery";
import {
  activeWorkResumeUrl,
  flushUnsavedWork,
  hasActiveWork,
  workSurvivesReload,
} from "@/lib/unsaved-work";

type VersionPayload = {
  deploymentId?: string | null;
  version?: string;
};

function currentDeploymentId() {
  return document.documentElement.getAttribute("data-dpl-id");
}

function currentAppVersion() {
  return document.documentElement.getAttribute("data-app-version");
}

function clearReloadState() {
  try {
    sessionStorage.removeItem(DEPLOY_RELOAD_KEY);
  } catch {
    /* ignore */
  }
}

function stripReloadParam() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(DEPLOY_RELOAD_PARAM)) return;
    url.searchParams.delete(DEPLOY_RELOAD_PARAM);
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, "", next);
  } catch {
    /* ignore */
  }
}

async function clearLegacyCaches() {
  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }
  } catch {
    /* ignore */
  }

  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    /* ignore */
  }
}

async function fetchVersion(): Promise<VersionPayload | null> {
  try {
    const response = await fetch("/api/version", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    return (await response.json()) as VersionPayload;
  } catch {
    return null;
  }
}

/** Returns true when a new version is waiting for the user to save first. */
function reloadIfStale(payload: VersionPayload) {
  const localId = currentDeploymentId();
  const localVersion = currentAppVersion();
  const deploymentMismatch = Boolean(
    payload.deploymentId && localId && payload.deploymentId !== localId
  );
  const versionMismatch = Boolean(
    payload.version && localVersion && payload.version !== localVersion
  );

  if (!deploymentMismatch && !versionMismatch) {
    clearReloadState();
    stripReloadParam();
    return false;
  }
  // Never reload over an open report, a recording, or a message being written.
  if (hasActiveWork()) return true;
  if (typeof window.__dhReloadFresh === "function") {
    window.__dhReloadFresh();
    return false;
  }
  window.location.reload();
  return false;
}

export default function DeploymentGuard() {
  const [updateReady, setUpdateReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveAndRefresh() {
    setSaving(true);
    setError("");
    const saved = await flushUnsavedWork();
    if (!saved && !workSurvivesReload()) {
      setSaving(false);
      setError("יש טקסט או הקלטה שעדיין לא נשמרו. אפשר לסיים, ואז לרענן.");
      return;
    }
    const url = activeWorkResumeUrl();
    if (url) window.location.assign(url);
    else window.location.reload();
  }

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const payload = await fetchVersion();
      if (cancelled || !payload) return;
      setUpdateReady(reloadIfStale(payload));
    };

    void clearLegacyCaches();
    void check();

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void check();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[80] border-b border-violet-200 bg-violet-50 px-5 py-3 text-center text-sm font-semibold text-violet-950 shadow-sm"
    >
      <p>יש גרסה חדשה של האתר. אפשר להמשיך לעבוד, ולרענן כשנוח.</p>
      {error ? <p className="mt-1 text-rose-800">{error}</p> : null}
      <button
        type="button"
        onClick={() => void saveAndRefresh()}
        disabled={saving}
        className="mt-2 rounded-full bg-violet-800 px-4 py-1.5 text-sm font-bold text-white disabled:opacity-60"
      >
        {saving ? "שמירה…" : "שמירה ורענון"}
      </button>
    </div>
  );
}
