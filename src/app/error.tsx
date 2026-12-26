"use client";

import { useEffect } from "react";
import "@/lib/deploy-recovery";

function isChunkError(error: unknown) {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : String(error ?? "");
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    message
  );
}

export default function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    if (!isChunkError(error)) return;
    if (typeof window.__dhReloadFresh === "function") {
      window.__dhReloadFresh();
      return;
    }
    window.location.reload();
  }, [error]);

  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 py-20 text-center"
    >
      <h1 className="text-2xl font-extrabold text-slate-900">הדף לא נטען במלואו</h1>
      <p className="mt-3 text-base leading-7 text-slate-700">
        אפשר לנסות שוב. אם התקלה נמשכת, רענון של הדף בדרך כלל פותר אותה.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-8 rounded-full gradient-bg px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/30"
      >
        לנסות שוב
      </button>
      {/* A full load, because the page that failed is still in memory. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="mt-5 text-sm font-semibold text-violet-800 underline underline-offset-2">
        לדף הבית
      </a>
    </main>
  );
}
