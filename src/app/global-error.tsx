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

export default function GlobalError({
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
    <html lang="he" dir="rtl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Arial, sans-serif",
          background: "#ffffff",
          color: "#241f47",
        }}
      >
        <main style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: 0 }}>הדף לא נטען במלואו</h1>
          <p style={{ marginTop: 12, lineHeight: 1.7 }}>
            אפשר לנסות שוב. אם התקלה נמשכת, רענון של הדף בדרך כלל פותר אותה.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 24,
              border: 0,
              borderRadius: 999,
              background: "#7c3aed",
              color: "#ffffff",
              fontWeight: 700,
              padding: "12px 24px",
              cursor: "pointer",
            }}
          >
            לנסות שוב
          </button>
          <p style={{ marginTop: 20 }}>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ color: "#5b21b6", fontWeight: 700 }}>
              לדף הבית
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
