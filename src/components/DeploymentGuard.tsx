"use client";

import { useEffect } from "react";
import {
  DEPLOY_RELOAD_KEY,
  DEPLOY_RELOAD_PARAM,
} from "@/lib/deploy-recovery";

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
    return;
  }
  if (typeof window.__dhReloadFresh === "function") {
    window.__dhReloadFresh();
    return;
  }
  window.location.reload();
}

export default function DeploymentGuard() {
  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const payload = await fetchVersion();
      if (cancelled || !payload) return;
      reloadIfStale(payload);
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

  return null;
}
